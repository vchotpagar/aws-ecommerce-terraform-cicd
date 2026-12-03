# 1. RDS साठी Private Subnets चा गट (DB Subnet Group)
resource "aws_db_subnet_group" "ecommerce_db_subnet_group" {
  name       = "desimart-db-subnet-group"
  subnet_ids = [aws_subnet.private_sub_1.id, aws_subnet.private_sub_2.id]

  tags = {
    Name = "DesiMart DB Subnet Group"
  }
}

# 2. Amazon RDS MySQL Database Instance
resource "aws_db_instance" "ecommerce_db" {
  identifier             = "desimart-mysql-db"
  allocated_storage      = 20
  storage_type           = "gp2"
  engine                 = "mysql"
  engine_version         = "8.0"
  instance_class         = "db.t3.micro"
  db_name                = "ecommercedb"
  username               = "admin"
  password               = "DesiMart2026"
  db_subnet_group_name   = aws_db_subnet_group.ecommerce_db_subnet_group.name
  vpc_security_group_ids = [aws_security_group.db_sg.id]
  publicly_accessible    = false
  skip_final_snapshot    = true

  tags = {
    Name = "DesiMart-RDS-MySQL"
  }
}

# 3. तयार झालेल्या डेटाबेसचा पत्ता (Endpoint) स्क्रीनवर दिसावा म्हणून
output "rds_endpoint" {
  value = aws_db_instance.ecommerce_db.address
}