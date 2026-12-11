import { AccessScope } from '@guardian/cdk/lib/constants/access';
import {
	GuLoggingStreamNameParameter,
	GuStack,
	type GuStackProps,
} from '@guardian/cdk/lib/constructs/core';
import { GuCname } from '@guardian/cdk/lib/constructs/dns';
import { GuLoadBalancedAppExperimental } from '@guardian/cdk/lib/experimental/patterns/gu-load-balanced-app';
import type { App } from 'aws-cdk-lib';
import { ArnFormat, Duration, RemovalPolicy } from 'aws-cdk-lib';
import { InstanceClass, InstanceSize, InstanceType } from 'aws-cdk-lib/aws-ec2';
import { Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import { Stream } from 'aws-cdk-lib/aws-kinesis';
import {
	JsonMutatorProcessor,
	JsonMutatorType,
	LogGroup,
	LogStream,
	ParserProcessor,
	ParserProcessorType,
	RetentionDays,
	Transformer,
} from 'aws-cdk-lib/aws-logs';
import { CfnPipe } from 'aws-cdk-lib/aws-pipes';

interface CdkPlaygroundProps extends Omit<GuStackProps, 'stage'> {
	/**
	 * The domain name to serve the application on.
	 */
	domainName: string;

	/**
	 * Which application build to run.
	 * This will typically match the build number provided by CI.
	 *
	 * @example
	 * process.env.GITHUB_RUN_NUMBER
	 */
	buildIdentifier: string;

	/**
	 * Which image to run.
	 * This should be the image digest (e.g. 'sha256:abc123') to ensure immutable deployments.
	 *
	 * @see https://docs.docker.com/dhi/core-concepts/digests
	 */
	imageIdentifier: string;

	/**
	 * Run zero ECS tasks and send all traffic to EC2.
	 */
	scaleEcsToZero?: boolean;

	/**
	 * Copy the application's logs from the account's logging Kinesis stream into a CloudWatch log group.
	 */
	forwardLogsToCloudWatch?: boolean;
}

export class CdkPlayground extends GuStack {
	constructor(scope: App, id: string, props: CdkPlaygroundProps) {
		super(scope, id, {
			...props,
			stage: 'CODE',
			env: { region: 'eu-west-1' },
		});

		const {
			buildIdentifier,
			imageIdentifier,
			domainName: ec2AppDomainName,
			scaleEcsToZero = false,
			forwardLogsToCloudWatch = false,
		} = props;

		const ec2App = 'cdk-playground';

		const { loadBalancer } = new GuLoadBalancedAppExperimental(this, {
			applicationPort: 9000,
			app: ec2App,
			access: { scope: AccessScope.PUBLIC },
			certificateProps: {
				domainName: ec2AppDomainName,
			},
			monitoringConfiguration: { noMonitoring: true },
			ec2Props: {
				versionedDeployments: {
					enabled: true,
					buildIdentifier,
				},
				instanceType: InstanceType.of(InstanceClass.T4G, InstanceSize.MICRO),
				userData: {
					distributable: {
						fileName: `${ec2App}-${buildIdentifier}.deb`,
						executionStatement: `dpkg -i /${ec2App}/${ec2App}-${buildIdentifier}.deb`,
					},
				},
				scaling: {
					minimumInstances: 1,
					maximumInstances: 10,
				},
				applicationLogging: {
					enabled: true,
					systemdUnitName: 'cdk-playground',
				},
				imageRecipe: 'arm64-jammy-java21-deploy-infrastructure',
				instanceMetricGranularity: '5Minute',
			},
			ecsProps: {
				imageIdentifier,
				memoryLimitMiB: 2048,
				cpu: 1024,
				repositoryName: 'guardian/cdk-playground/cdk-playground',
				scaling: {
					minimumTasks: scaleEcsToZero ? 0 : 1,
					maximumTasks: scaleEcsToZero ? 0 : 2,
				},
			},
			targetGroupWeights: {
				ec2: 1,
				// A weighted target group with no tasks would return 503s for its share of traffic
				ecs: scaleEcsToZero ? 0 : 1,
			},
		});

		new GuCname(this, 'EC2AppDNS', {
			app: ec2App,
			ttl: Duration.hours(1),
			domainName: ec2AppDomainName,
			resourceRecord: loadBalancer.loadBalancerDnsName,
		});

		if (forwardLogsToCloudWatch) {
			const loggingStream = Stream.fromStreamArn(
				this,
				'LoggingStream',
				this.formatArn({
					service: 'kinesis',
					resource: 'stream',
					resourceName:
						GuLoggingStreamNameParameter.getInstance(this).valueAsString,
				}),
			);

			const logGroup = new LogGroup(this, 'ForwardedLogs', {
				logGroupName: `/kinesis-forwarded/${this.stack}/${this.stage}/${ec2App}`,
				retention: RetentionDays.ONE_WEEK,
				removalPolicy: RemovalPolicy.DESTROY,
			});

			// The pipe wraps each record as {"data": {...}}, so lift the record's fields to the top level,
			// letting queries use e.g. `level` rather than `data.level`, like other JSON log groups
			new Transformer(this, 'ForwardedLogsTransformer', {
				transformerName: 'unwrap-data',
				logGroup,
				transformerConfig: [
					new ParserProcessor({
						type: ParserProcessorType.GROK,
						grokOptions: {
							// Matches `{"data": {...}}` without escaped braces, as `\{"data": ...\}` captured nothing
							match: '%{DATA}: %{GREEDYDATA:forwarded_record}}',
						},
					}),
					new ParserProcessor({
						type: ParserProcessorType.JSON,
						jsonOptions: { source: 'forwarded_record' },
					}),
					new JsonMutatorProcessor({
						type: JsonMutatorType.DELETE_KEYS,
						deleteKeysOptions: { withKeys: ['forwarded_record'] },
					}),
				],
			});

			const logStream = new LogStream(this, 'ForwardedLogsStream', {
				logGroup,
				logStreamName: 'kinesis',
				removalPolicy: RemovalPolicy.DESTROY,
			});

			const pipeRole = new Role(this, 'LogForwarderPipeRole', {
				assumedBy: new ServicePrincipal('pipes.amazonaws.com'),
			});
			loggingStream.grantRead(pipeRole);
			logGroup.grantWrite(pipeRole);

			const pipe = new CfnPipe(this, 'LogForwarderPipe', {
				roleArn: pipeRole.roleArn,
				source: loggingStream.streamArn,
				sourceParameters: {
					kinesisStreamParameters: {
						startingPosition: 'LATEST',
						// The default (-1) retries forever, blocking the shard
						maximumRetryAttempts: 3,
					},
					filterCriteria: {
						filters: [
							{
								pattern: JSON.stringify({
									data: {
										stack: [this.stack],
										stage: [this.stage],
										app: [ec2App],
										// Excludes records shipped from CloudWatch, which could otherwise loop back through this pipe
										ShippedBy: ['devx-logs'],
									},
								}),
							},
						],
					},
				},
				target: this.formatArn({
					service: 'logs',
					resource: 'log-group',
					resourceName: logGroup.logGroupName,
					arnFormat: ArnFormat.COLON_RESOURCE_NAME,
				}),
				targetParameters: {
					// Without a template the message would be the Kinesis envelope with base64 data
					inputTemplate: '{"data": <$.data>}',
					cloudWatchLogsParameters: {
						logStreamName: logStream.logStreamName,
					},
				},
			});
			// Pipe creation validates the role, so its policy must be attached first
			pipe.node.addDependency(pipeRole);
		}
	}
}
