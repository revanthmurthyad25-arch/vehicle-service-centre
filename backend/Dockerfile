FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B package

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd -r workshop && useradd -r -g workshop workshop
COPY --from=build /build/target/job-card-management-0.0.1-SNAPSHOT.jar app.jar
USER workshop
EXPOSE 10000
ENTRYPOINT ["java","-Xms64m","-Xmx256m","-XX:MaxMetaspaceSize=128m","-XX:+UseSerialGC","-jar","app.jar"]
