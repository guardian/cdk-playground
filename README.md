# CDK Playground

A minimal Scala Play app running in EC2 using infrastructure provided by [@guardian/cdk](https://github.com/guardian/cdk) (aka GuCDK).

The purpose of this repository is to offer a "real life" application to test GuCDK on that is isolated from in use production applications.

That is, CDK Playground offers a low risk environment to experiment with.

## Developing
The CDK stack is defined in the [cdk](./cdk) directory.

There are a couple of helpful scripts in the [script](./script) directory:
1. `./script/start-play` to run the Play app
2. `./script/start-cdk` to start Jest in watch mode, to test the CDK stack
3. `./script/build-cdk` to synthesise the CDK stack into a template
4. `./script/switch-cdk` to install GuCDK from a GitHub branch. This is useful to test changes _without_ publishing to NPM first.
5. `./script/scale-out` to simulate a scale out event, increasing the capacity of the autoscaling group
6. `./script/scale-in` to simulate a scale in event, decreasing the capacity of the autoscaling group

## Deploying
The app is set up in the usual way, with CI on each branch (via GitHub Actions) and [CD](https://riffraff.gutools.co.uk/deployment/history?projectName=devx%3A%3Acdk-playground&stage=CODE&pageSize=20&page=1) on `main`.

The GitHub Actions workflow deploys the Lambda and ECS stacks to PROD on pushes
to `main`. It also supports manual deployments to the selected `CODE` or `PROD`
GitHub environment, rebuilding artifacts for each manual run. PR runs build and
upload CODE artifacts without deploying.

Each environment must provide `CDK_ECS_DEPLOY_ROLE_ARN`, with an OIDC trust
policy allowing that environment. The target account needs the SSM parameters
and DNS/certificate infrastructure used by the stacks. Configure GitHub
environment protection rules as appropriate.

The workflow does not publish or update Lambda code. Before creating a Lambda
stack, its ZIP must be made available separately in the distribution bucket at
`deploy/<stage>/cdk-playground-lambda/cdk-playground-lambda.zip`. Replacing the
object at that fixed key does not itself cause CloudFormation to update the
function; updating Lambda code requires a separate deployment process.
