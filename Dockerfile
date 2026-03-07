FROM node:18

RUN npm install -g @bubblewrap/cli

# Install OpenJDK 17
RUN apt-get update && \
    apt-get install -y openjdk-17-jdk && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Set environment variables
ENV JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
ENV PATH=$PATH:$JAVA_HOME/bin

# Create bubblewrap config
RUN mkdir -p /root/.bubblewrap
RUN echo '{"jdkPath": "/usr/lib/jvm/java-17-openjdk-amd64", "androidSdkPath": "/opt/android-sdk"}' > /root/.bubblewrap/config.json

WORKDIR /app