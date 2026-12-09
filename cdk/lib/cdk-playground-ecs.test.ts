import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { CdkPlaygroundEcs } from './cdk-playground-ecs';

describe('The cdk-playground infrastructure definition', () => {
	it('matches the snapshot for ECS', () => {
		const app = new App({ outdir: '/tmp/cdk.out' });
		const stack = new CdkPlaygroundEcs(app, 'CdkPlaygroundEcs-CODE', {
			stage: 'CODE',
			imageIdentifier: 'sha256:12345',
			riffRaffProjectName: 'devx::cdk-playground',
		});
		expect(Template.fromStack(stack).toJSON()).toMatchSnapshot();
	});

	it('uses the PROD domain and stage', () => {
		const app = new App();
		const stack = new CdkPlaygroundEcs(app, 'CdkPlaygroundEcs-PROD', {
			stage: 'PROD',
			imageIdentifier: 'sha256:12345',
		});
		const template = Template.fromStack(stack);
		template.hasResourceProperties('Guardian::DNS::RecordSet', {
			Name: 'cdk-playground-ecs.gutools.co.uk',
			Stage: 'PROD',
		});
		template.hasResourceProperties('AWS::CertificateManager::Certificate', {
			DomainName: 'cdk-playground-ecs.gutools.co.uk',
		});
	});
});
