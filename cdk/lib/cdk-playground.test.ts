import test from 'node:test';
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { CdkPlayground } from './cdk-playground';

void test('The cdk-playground infrastructure definition matches the snapshot', (t) => {
	const app = new App();
	const stack = new CdkPlayground(app, 'CdkPlayground-CODE', {
		buildIdentifier: 'TEST',
		imageIdentifier: 'sha256:12345',
		riffRaffProjectName: 'devx::cdk-playground',
	});
	const template = Template.fromStack(stack);

	t.assert.snapshot(template.toJSON());
});
