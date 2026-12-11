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