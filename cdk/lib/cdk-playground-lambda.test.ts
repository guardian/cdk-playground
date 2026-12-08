import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { CdkPlaygroundLambda } from './cdk-playground-lambda';

describe('The cdk-playground infrastructure definition', () => {
	it('matches the snapshot for Lambda', () => {
		const app = new App({ outdir: '/tmp/cdk.out' });
		const stack = new CdkPlaygroundLambda(app, 'CdkPlaygroundLambda-CODE', {
			stage: 'CODE',
			riffRaffProjectName: 'devx::cdk-playground',
		});
		expect(Template.fromStack(stack).toJSON()).toMatchSnapshot();
	});

	it.each(['CODE', 'PROD'] as const)(
		'uses a stage-specific Lambda artifact for %s',
		(stage) => {
			const app = new App();
			const stack = new CdkPlaygroundLambda(app, `Lambda-${stage}`, {
				stage,
			});
			const template = Template.fromStack(stack);
			template.hasResourceProperties('AWS::Lambda::Function', {
				Environment: { Variables: { STAGE: stage } },
				Code: {
					S3Key: `deploy/${stage}/cdk-playground-lambda/cdk-playground-lambda.zip`,
				},
			});
			template.hasResourceProperties('Guardian::DNS::RecordSet', {
				Name:
					stage === 'CODE'
						? 'cdk-playground-lambda.code.dev-gutools.co.uk'
						: 'cdk-playground-lambda.gutools.co.uk',
				Stage: stage,
			});
		},
	);
});
