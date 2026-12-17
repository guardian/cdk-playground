import test from 'node:test';
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { EventForwarder } from './event-forwarder';

void test('The EventForwarder stack matches the snapshot for CODE', (t) => {
	const app = new App();
	const stack = new EventForwarder(app, 'EventForwarder-CODE', {
		riffRaffProjectName: 'devx::cdk-playground',
	});
	const template = Template.fromStack(stack);

	t.assert.snapshot(template.toJSON());
});
