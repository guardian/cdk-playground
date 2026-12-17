import test from 'node:test';
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { CdkPlaygroundLambda } from './cdk-playground-lambda';

void test('The cdk-playground infrastructure definition matches the snapshot for Lambda', (t) => {
	const app = new App();
	const stack = new CdkPlaygroundLambda(app, 'CdkPlaygroundLambda-CODE', {
		riffRaffProjectName: 'devx::cdk-playground',
	});
	const template = Template.fromStack(stack);

	t.assert.snapshot(template.toJSON());
});
