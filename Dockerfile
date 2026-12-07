FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    git \
    && rm -rf /var/lib/apt/lists/*

# Clone both repos
RUN git clone --depth 1 https://github.com/Jathin-24/hisaabbol.git ./hisaabbol && \
    git clone --depth 1 https://github.com/Jathin-24/foreman.git ./foreman

# Install hisaabbol backend dependencies
RUN pip install --no-cache-dir -r hisaabbol/backend/requirements.txt 2>/dev/null || pip install fastapi uvicorn python-multipart python-dotenv supabase

# Install foreman dependencies
RUN pip install --no-cache-dir -r foreman/requirements.txt 2>/dev/null || pip install fastapi uvicorn python-dotenv supabase

# Create start script for multi-port service
COPY start-services.sh ./start-services.sh
RUN chmod +x ./start-services.sh

# Expose both ports
EXPOSE 5000 5001

ENTRYPOINT ["./start-services.sh"]
