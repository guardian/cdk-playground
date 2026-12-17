import test from 'node:test';
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { CdkPlaygroundEcs } from './cdk-playground-ecs';

void test('The cdk-playground infrastructure definition matches the snapshot for ECS', (t) => {
	const app = new App();
	const stack = new CdkPlaygroundEcs(app, 'CdkPlaygroundEcs-CODE', {
		imageIdentifier: 'sha256:12345',
		riffRaffProjectName: 'devx::cdk-playground',
	});
	const template = Template.fromStack(stack);

	t.assert.snapshot(template.toJSON());
});
