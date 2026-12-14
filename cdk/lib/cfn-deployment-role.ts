import type { GuStackProps } from '@guardian/cdk/lib/constructs/core';
import { GuStack } from '@guardian/cdk/lib/constructs/core';
import {
	GuAllowPolicy,
	GuGithubActionsRole,
} from '@guardian/cdk/lib/constructs/iam';
import type { App } from 'aws-cdk-lib';
import { Effect, PolicyStatement, ServicePrincipal } from 'aws-cdk-lib/aws-iam';

export class CfnDeploymentRole extends GuStack {
	constructor(app: App, id: string, props: GuStackProps) {
		super(app, id, props);

		new GuGithubActionsRole(this, {
			condition: {
				githubOrganisation: 'guardian@164318',
				repositories: 'cdk-playground@361767568:*',
			},
			policies: [
				new GuAllowPolicy(this, 'DeploymentPolicy', {
					actions: ['cloudformation:*'],
					resources: ['*'],
				}),
			],
		}).assumeRolePolicy?.addStatements(
			new PolicyStatement({
				principals: [new ServicePrincipal('cloudformation.amazonaws.com')],
				actions: ['sts:AssumeRole'],
				effect: Effect.ALLOW,
			}),
		);
	}
}
