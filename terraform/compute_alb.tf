# 1. CloudWatch Log Group (अ‍ॅप्लिकेशन लॉग्ससाठी)
resource "aws_cloudwatch_log_group" "ecs_logs" {
  name              = "/ecs/desimart-ecommerce"
  retention_in_days = 7
}

# 2. ECS ला ECR आणि CloudWatch वापरण्यासाठी IAM Role
resource "aws_iam_role" "ecs_task_execution_role" {
  name = "desimart-ecs-task-execution-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        Service = "ecs-tasks.amazonaws.com"
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "ecs_task_execution_policy" {
  role       = aws_iam_role.ecs_task_execution_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

# 3. Application Load Balancer (Presentation Layer)
resource "aws_lb" "ecommerce_alb" {
  name               = "desimart-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb_sg.id]
  subnets            = [aws_subnet.public_sub_1.id, aws_subnet.public_sub_2.id]
}

resource "aws_lb_target_group" "ecommerce_tg" {
  name        = "desimart-tg"
  port        = 3000
  protocol    = "HTTP"
  vpc_id      = aws_vpc.ecommerce_vpc.id
  target_type = "ip"

  health_check {
    path                = "/health"
    interval            = 30
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }
}

resource "aws_lb_listener" "http_listener" {
  load_balancer_arn = aws_lb.ecommerce_alb.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.ecommerce_tg.arn
  }
}

# 4. ECS Cluster आणि Task Definition (Application Layer)
resource "aws_ecs_cluster" "ecommerce_cluster" {
  name = "desimart-ecs-cluster"
}

resource "aws_ecs_task_definition" "ecommerce_task" {
  family                   = "desimart-task"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = aws_iam_role.ecs_task_execution_role.arn

  container_definitions = jsonencode([{
    name      = "desimart-container"
    image     = "${aws_ecr_repository.ecommerce_repo.repository_url}:latest"
    essential = true
    portMappings = [{
      containerPort = 3000
      hostPort      = 3000
    }]
    environment = [
      { name = "DB_HOST", value = aws_db_instance.ecommerce_db.address },
      { name = "DB_USER", value = "admin" },
      { name = "DB_PASSWORD", value = "DesiMart2026" },
      { name = "DB_NAME", value = "ecommercedb" }
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.ecs_logs.name
        "awslogs-region"        = "ap-southeast-2"
        "awslogs-stream-prefix" = "ecs"
      }
    }
  }])
}

# 5. ECS Fargate Service (कंटेनर सतत चालू ठेवण्यासाठी)
resource "aws_ecs_service" "ecommerce_service" {
  name            = "desimart-service"
  cluster         = aws_ecs_cluster.ecommerce_cluster.id
  task_definition = aws_ecs_task_definition.ecommerce_task.arn
  desired_count   = 1
  launch_type     = "FARGATE"

  network_configuration {
    subnets          = [aws_subnet.public_sub_1.id, aws_subnet.public_sub_2.id]
    security_groups  = [aws_security_group.app_sg.id]
    assign_public_ip = true
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.ecommerce_tg.arn
    container_name   = "desimart-container"
    container_port   = 3000
  }

  depends_on = [aws_lb_listener.http_listener]
}

# 6. CloudWatch High CPU Alarm (मॉनिटरिंगसाठी)
resource "aws_cloudwatch_metric_alarm" "high_cpu" {
  alarm_name          = "desimart-ecs-high-cpu"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = 80

  dimensions = {
    ClusterName = aws_ecs_cluster.ecommerce_cluster.name
    ServiceName = aws_ecs_service.ecommerce_service.name
  }
}

# 7. वेबसाइट उघडण्यासाठी Load Balancer चा पत्ता (URL)
output "website_url" {
  value = "http://${aws_lb.ecommerce_alb.dns_name}"
}