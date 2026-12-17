import { AccessScope } from '@guardian/cdk/lib/constants/access';
import { GuStack, type GuStackProps } from '@guardian/cdk/lib/constructs/core';
import { GuCname } from '@guardian/cdk/lib/constructs/dns';
import { GuLoadBalancedAppExperimental } from '@guardian/cdk/lib/experimental/patterns/gu-load-balanced-app';
import type { App } from 'aws-cdk-lib';
import { Duration, Size } from 'aws-cdk-lib';
import { BurstablePerformance } from 'aws-cdk-lib/aws-ec2';

type CdkPlaygroundEcsProps = Omit<GuStackProps, 'stack' | 'stage'>;

// For now, we provision all of this infrastructure via constructs as part of this repo.
// Once we've figured out the details we'd aim to provide this to users via a GuCDK pattern instead.
export class CdkPlaygroundEcs extends GuStack {
	constructor(scope: App, id: string, props: CdkPlaygroundEcsProps) {
		super(scope, id, {
			...props,
			stack: 'deploy',
			stage: 'CODE',
			env: { region: 'eu-west-1' },
		});

		const app = 'cdk-playground';
		const domainName = 'cdk-playground-ecs.code.dev-gutools.co.uk';

		const { loadBalancer } = new GuLoadBalancedAppExperimental(this, {
			access: { scope: AccessScope.PUBLIC },
			app,
			applicationPort: 9000,
			certificateProps: {
				domainName,
			},
			monitoringConfiguration: { noMonitoring: true },
			ecsProps: {
				imageIdentifier: {
					parameterized: true,
					initial:
						'sha256:534ef59a005e21da985945c5184fe3c7d8744aefc981739d174ea68ef960e755',
				},
				memoryLimitMiB: 2048,
				cpu: 1024,
				repositoryName: 'guardian/cdk-playground/cdk-playground',
				scaling: {
					minimumTasks: 1,
					maximumTasks: 2,
				},
				managedInstancesCapacityProviders: {
					activeProvider: {
						versionName: '',
						instanceRequirements: {
							memoryMin: Size.mebibytes(2048),
							burstablePerformance: BurstablePerformance.REQUIRED,
							vCpuCountMin: 1,
							allowedInstanceTypes: ['t4g.*'],
						},
					},
				},
			},
		});

		new GuCname(this, 'EcsDns', {
			app,
			ttl: Duration.minutes(1),
			domainName,
			resourceRecord: loadBalancer.loadBalancerDnsName,
		});
	}
}
