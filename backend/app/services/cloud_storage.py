"""
SportIQ Cloud Video Storage Service (S3 / Cloudflare R2 compatible)
------------------------------------------------------------------
Uses boto3 when S3_* environment variables are configured.
Gracefully falls back to local storage when unconfigured so local dev
and Render free-tier deployments continue working without interruption.
"""

import os
import logging
from typing import Optional

logger = logging.getLogger("sportiq.cloud_storage")


class CloudStorageService:
    def __init__(self):
        self.bucket = os.getenv("S3_BUCKET_NAME", "").strip()
        self.endpoint_url = os.getenv("S3_ENDPOINT_URL", "").strip() or None
        self.region = os.getenv("S3_REGION", "auto").strip()
        self.access_key = os.getenv("S3_ACCESS_KEY_ID", "").strip()
        self.secret_key = os.getenv("S3_SECRET_ACCESS_KEY", "").strip()
        self._client = None

    def is_enabled(self) -> bool:
        return bool(self.bucket and self.access_key and self.secret_key)

    def _get_client(self):
        if self._client is not None:
            return self._client
        if not self.is_enabled():
            return None
        try:
            import boto3  # type: ignore
            self._client = boto3.client(
                "s3",
                endpoint_url=self.endpoint_url,
                region_name=self.region,
                aws_access_key_id=self.access_key,
                aws_secret_access_key=self.secret_key,
            )
            return self._client
        except Exception as e:
            logger.error(f"Failed to initialize S3/R2 client: {e}")
            return None

    def upload_file(self, local_path: str, object_key: str, content_type: str = "video/mp4") -> Optional[str]:
        """Uploads a local file to S3/R2. Returns object_key on success, None if disabled/failed."""
        client = self._get_client()
        if not client or not os.path.exists(local_path):
            return None
        try:
            client.upload_file(
                local_path,
                self.bucket,
                object_key,
                ExtraArgs={"ContentType": content_type},
            )
            logger.info(f"Uploaded {object_key} to cloud bucket {self.bucket}")
            return object_key
        except Exception as e:
            logger.error(f"Cloud upload failed for {object_key}: {e}")
            return None

    def generate_presigned_url(self, object_key: str, expires_in: int = 3600) -> Optional[str]:
        """Generates a temporary signed URL for private video/report access."""
        client = self._get_client()
        if not client or not object_key:
            return None
        try:
            return client.generate_presigned_url(
                "get_object",
                Params={"Bucket": self.bucket, "Key": object_key},
                ExpiresIn=expires_in,
            )
        except Exception as e:
            logger.error(f"Failed to generate presigned URL for {object_key}: {e}")
            return None

    def delete_file(self, object_key: str) -> bool:
        """Deletes an object from S3/R2."""
        client = self._get_client()
        if not client or not object_key:
            return False
        try:
            client.delete_object(Bucket=self.bucket, Key=object_key)
            return True
        except Exception as e:
            logger.error(f"Cloud delete failed for {object_key}: {e}")
            return False


cloud_storage = CloudStorageService()
