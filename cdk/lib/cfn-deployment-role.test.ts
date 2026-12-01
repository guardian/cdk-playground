import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { CfnDeploymentRole } from './cfn-deployment-role';

describe('The cfn deployment role definition', () => {
	it('matches the snapshot', () => {
		const app = new App();
		const stack = new CfnDeploymentRole(app, 'DeploymentRole', {
			stack: 'deploy',
			stage: 'CODE',
		});
		expect(Template.fromStack(stack).toJSON()).toMatchSnapshot();
	});
});
