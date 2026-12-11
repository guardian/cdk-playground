import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { CdkPlayground } from './cdk-playground';

describe('The cdk-playground infrastructure definition', () => {
	it('matches the snapshot', () => {
		const app = new App({ outdir: '/tmp/cdk.out' });
		const stack = new CdkPlayground(app, 'CdkPlayground-CODE', {
			stack: 'deploy',
			domainName: 'cdk-playground.code.dev-gutools.co.uk',
			buildIdentifier: 'TEST',
			imageIdentifier: 'sha256:12345',
			riffRaffProjectName: 'devx::cdk-playground',
		});
		expect(Template.fromStack(stack).toJSON()).toMatchSnapshot();
	});

	it('matches the snapshot for the developer playground stack', () => {
		const app = new App({ outdir: '/tmp/cdk.out' });
		const stack = new CdkPlayground(
			app,
			'CdkPlaygroundDeveloperPlayground-CODE',
			{
				stack: 'playground',
				domainName: 'cdk-playground.code.dev-guardianapis.com',
				buildIdentifier: 'TEST',
				imageIdentifier: 'sha256:12345',
				scaleEcsToZero: true,
				forwardLogsToCloudWatch: true,
				riffRaffProjectName: 'devx::cdk-playground',
			},
		);
		expect(Template.fromStack(stack).toJSON()).toMatchSnapshot();
	});
});
