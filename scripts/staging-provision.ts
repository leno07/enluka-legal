/**
 * Milestone 2D-Execution — staging provisioning helper. Loads .env.staging, checks
 * the staging guard (fail-closed), verifies connectivity, and creates the private
 * buckets idempotently. Prints NO secrets — only hosts/labels and pass/fail. Run:
 *   npx tsx scripts/staging-provision.ts
 */
import { config } from "dotenv";
config({ path: ".env.staging" });

import {
  S3Client,
  CreateBucketCommand,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";
import { evaluateStagingGuard, hostOf } from "../src/lib/staging/environment";

async function main() {
  const guard = evaluateStagingGuard();
  console.log("guard:", JSON.stringify(guard));
  console.log("db host:", hostOf(process.env.DATABASE_URL));
  console.log("redis host:", hostOf(process.env.REDIS_URL));
  console.log("s3 endpoint host:", hostOf(process.env.S3_ENDPOINT));
  if (!guard.ok) {
    console.error("REFUSING — staging guard not satisfied.");
    process.exit(2);
  }

  const s3 = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || "auto",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY!,
      secretAccessKey: process.env.S3_SECRET_KEY!,
    },
    forcePathStyle: true,
  });

  const buckets = [
    process.env.S3_BUCKET_DOCUMENTS!,
    process.env.S3_BUCKET_BUNDLES!,
    process.env.S3_BUCKET_COURT_ORDERS!,
  ];
  for (const bucket of buckets) {
    try {
      await s3.send(new HeadBucketCommand({ Bucket: bucket }));
      console.log(`bucket ok (exists): ${bucket}`);
    } catch {
      try {
        await s3.send(new CreateBucketCommand({ Bucket: bucket }));
        console.log(`bucket created: ${bucket}`);
      } catch (err) {
        console.error(`bucket FAILED: ${bucket} — ${(err as Error).name}`);
        process.exitCode = 1;
      }
    }
  }
  console.log("provision: done");
}

main().catch((e) => {
  console.error("provision error:", (e as Error).name);
  process.exit(1);
});
