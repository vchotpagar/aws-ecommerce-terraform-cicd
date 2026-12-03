# 1. मुख्य VPC (आपले खाजगी क्लाउड नेटवर्क)
resource "aws_vpc" "ecommerce_vpc" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = {
    Name = "desimart-3tier-vpc"
  }
}

# 2. इंटरनेटशी जोडण्यासाठी Internet Gateway
resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.ecommerce_vpc.id

  tags = {
    Name = "desimart-igw"
  }
}

# 3. दोन Public Subnets (ALB आणि App साठी - High Availability)
resource "aws_subnet" "public_sub_1" {
  vpc_id                  = aws_vpc.ecommerce_vpc.id
  cidr_block              = "10.0.1.0/24"
  availability_zone       = "ap-southeast-2a"
  map_public_ip_on_launch = true

  tags = { Name = "desimart-public-sub-1" }
}

resource "aws_subnet" "public_sub_2" {
  vpc_id                  = aws_vpc.ecommerce_vpc.id
  cidr_block              = "10.0.2.0/24"
  availability_zone       = "ap-southeast-2b"
  map_public_ip_on_launch = true

  tags = { Name = "desimart-public-sub-2" }
}

# 4. दोन Private Subnets (सुरक्षित RDS डेटाबेससाठी)
resource "aws_subnet" "private_sub_1" {
  vpc_id            = aws_vpc.ecommerce_vpc.id
  cidr_block        = "10.0.3.0/24"
  availability_zone = "ap-southeast-2a"

  tags = { Name = "desimart-private-sub-1" }
}

resource "aws_subnet" "private_sub_2" {
  vpc_id            = aws_vpc.ecommerce_vpc.id
  cidr_block        = "10.0.4.0/24"
  availability_zone = "ap-southeast-2b"

  tags = { Name = "desimart-private-sub-2" }
}

# 5. Public Route Table (इंटरनेटचा रस्ता दाखवण्यासाठी)
resource "aws_route_table" "public_rt" {
  vpc_id = aws_vpc.ecommerce_vpc.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }

  tags = { Name = "desimart-public-rt" }
}

resource "aws_route_table_association" "pub_assoc_1" {
  subnet_id      = aws_subnet.public_sub_1.id
  route_table_id = aws_route_table.public_rt.id
}

resource "aws_route_table_association" "pub_assoc_2" {
  subnet_id      = aws_subnet.public_sub_2.id
  route_table_id = aws_route_table.public_rt.id
}

# 6. Security Group 1: Load Balancer साठी (Port 80 Open to Internet)
resource "aws_security_group" "alb_sg" {
  name        = "desimart-alb-sg"
  description = "Allow HTTP inbound traffic"
  vpc_id      = aws_vpc.ecommerce_vpc.id

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# 7. Security Group 2: Application (ECS) साठी (फक्त ALB कडूनच पोर्ट 3000 वर ट्रॅफिक येईल)
resource "aws_security_group" "app_sg" {
  name        = "desimart-app-sg"
  description = "Allow traffic only from ALB"
  vpc_id      = aws_vpc.ecommerce_vpc.id

  ingress {
    from_port       = 3000
    to_port         = 3000
    protocol        = "tcp"
    security_groups = [aws_security_group.alb_sg.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# 8. Security Group 3: Database (RDS) साठी (फक्त App कडूनच पोर्ट 3306 वर ट्रॅफिक येईल)
resource "aws_security_group" "db_sg" {
  name        = "desimart-db-sg"
  description = "Allow MySQL traffic only from App tier"
  vpc_id      = aws_vpc.ecommerce_vpc.id

  ingress {
    from_port       = 3306
    to_port         = 3306
    protocol        = "tcp"
    security_groups = [aws_security_group.app_sg.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}