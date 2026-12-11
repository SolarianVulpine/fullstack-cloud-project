import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

const frontendBucket = new aws.s3.Bucket("frontend-bucket", {
        forceDestroy: true,
});

const publicAccessBlock = new aws.s3.BucketPublicAccessBlock(
        "frontend-public-access",
        {
                bucket: frontendBucket.id,
                blockPublicAcls: true,
                ignorePublicAcls: true,
                blockPublicPolicy: false,
                restrictPublicBuckets: false,
        }
);

const websiteConfig = new aws.s3.BucketWebsiteConfiguration(
        "frontend-website",
        {
                bucket: frontendBucket.id,
                indexDocument: { suffix: "index.html" },
                errorDocument: { key: "index.html" },
        }
);

const bucketPolicy = new aws.s3.BucketPolicy(
        "frontend-bucket-policy",
        {
                bucket: frontendBucket.id,
                policy: frontendBucket.arn.apply((arn) =>
                        JSON.stringify({
                                Version: "2012-10-17",
                                Statement: [
                                        {
                                                Sid: "PublicReadGetObject",
                                                Effect: "Allow",
                                                Principal: "*",
                                                Action: "s3:GetObject",
                                                Resource: `${arn}/*`,
                                        },
                                ],
                        })
                ),
        },
        { dependsOn: [publicAccessBlock] }
);

export const bucketName = frontendBucket.bucket;
export const websiteUrl = websiteConfig.websiteEndpoint;

const backendBucket = new aws.s3.Bucket("backend-bucket", {
        forceDestroy: true,
});

const dbPassword = new pulumi.Config().requireSecret("dbPassword");

const database = new aws.rds.Instance("backend-database", {
        identifier: "fullstack-cloud-database",
        engine: "postgres",
        engineVersion: "16",
        instanceClass: "db.t4g.micro",
        allocatedStorage: 20,
        maxAllocatedStorage: 20,
        storageType: "gp3",
        dbName: "appdb",
        username: "appadmin",
        password: dbPassword,
        port: 5432,
        publiclyAccessible: false,
        skipFinalSnapshot: true,
});

const backendApplication = new aws.elasticbeanstalk.Application("backend-application", {
        name: "fullstack-cloud-backend",
        description: "Docker backend for the full-stack cloud project",
});

const ebInstanceRole = new aws.iam.Role("backend-eb-instance-role", {
        assumeRolePolicy: JSON.stringify({
                Version: "2012-10-17",
                Statement: [{
                        Effect: "Allow",
                        Principal: { Service: "ec2.amazonaws.com" },
                        Action: "sts:AssumeRole",
                }],
        }),
});

const ebInstancePolicies = [
        "arn:aws:iam::aws:policy/AWSElasticBeanstalkWebTier",
        "arn:aws:iam::aws:policy/AWSElasticBeanstalkWorkerTier",
        "arn:aws:iam::aws:policy/AWSElasticBeanstalkMulticontainerDocker",
];

ebInstancePolicies.forEach((policyArn, index) => {
        new aws.iam.RolePolicyAttachment(`backend-eb-instance-policy-${index}`, {
                role: ebInstanceRole.name,
                policyArn,
        });
});

const ebInstanceProfile = new aws.iam.InstanceProfile("backend-eb-instance-profile", {
        role: ebInstanceRole.name,
});

const ebServiceRole = new aws.iam.Role("backend-eb-service-role", {
        assumeRolePolicy: JSON.stringify({
                Version: "2012-10-17",
                Statement: [{
                        Effect: "Allow",
                        Principal: { Service: "elasticbeanstalk.amazonaws.com" },
                        Action: "sts:AssumeRole",
                }],
        }),
});

new aws.iam.RolePolicyAttachment("backend-eb-service-policy", {
        role: ebServiceRole.name,
        policyArn: "arn:aws:iam::aws:policy/AWSElasticBeanstalkManagedUpdatesCustomerRolePolicy",
});

new aws.iam.RolePolicyAttachment("backend-eb-health-policy", {
        role: ebServiceRole.name,
        policyArn: "arn:aws:iam::aws:policy/service-role/AWSElasticBeanstalkEnhancedHealth",
});

const backendEnvironment = new aws.elasticbeanstalk.Environment("backend-environment", {
        name: "fullstack-cloud-backend-env",
        application: backendApplication.name,
        solutionStackName: "64bit Amazon Linux 2023 v4.15.0 running Docker",
        cnamePrefix: "fullstack-cloud-backend",
        settings: [
                {
                        namespace: "aws:autoscaling:launchconfiguration",
                        name: "IamInstanceProfile",
                        value: ebInstanceProfile.name,
                },
                {
                        namespace: "aws:elasticbeanstalk:environment",
                        name: "ServiceRole",
                        value: ebServiceRole.name,
                },
                {
                        namespace: "aws:elasticbeanstalk:environment",
                        name: "EnvironmentType",
                        value: "SingleInstance",
                },
                {
                        namespace: "aws:elasticbeanstalk:application:environment",
                        name: "DB_USER",
                        value: "appadmin",
                },
                {
                        namespace: "aws:elasticbeanstalk:application:environment",
                        name: "DB_HOST",
                        value: database.address,
                },
                {
                        namespace: "aws:elasticbeanstalk:application:environment",
                        name: "DB_NAME",
                        value: "appdb",
                },
                {
                        namespace: "aws:elasticbeanstalk:application:environment",
                        name: "DB_PASSWORD",
                        value: dbPassword,
                },
                {
                        namespace: "aws:elasticbeanstalk:application:environment",
                        name: "DB_PORT",
                        value: "5432",
                },
                {
                        namespace: "aws:elasticbeanstalk:application:environment",
                        name: "PORT",
                        value: "3001",
                },
        ],
});

export const backendBucketName = backendBucket.bucket;
export const backendApplicationName = backendApplication.name;
export const backendEnvironmentName = backendEnvironment.name;
export const backendUrl = pulumi.interpolate`http://${backendEnvironment.cname}`;
export const databaseEndpoint = database.address;