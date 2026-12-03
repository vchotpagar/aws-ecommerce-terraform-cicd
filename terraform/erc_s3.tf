# 1. Docker Image ठेवण्यासाठी Amazon ECR Repository
resource "aws_ecr_repository" "ecommerce_repo" {
  name                 = "desimart-ecommerce-repo"
  image_tag_mutability = "MUTABLE"
  force_delete         = true

  image_scanning_configuration {
    scan_on_push = true
  }
}

# 2. ई-कॉमर्स प्रोडक्ट इमेजेससाठी S3 Bucket
resource "aws_s3_bucket" "ecommerce_assets" {
  bucket_prefix = "desimart-assets-"
  force_destroy = true
}

# 3. तयार झालेल्या ECR चा पत्ता (URL) स्क्रीनवर दिसावा म्हणून Output Block
output "ecr_repository_url" {
  value = aws_ecr_repository.ecommerce_repo.repository_url
}