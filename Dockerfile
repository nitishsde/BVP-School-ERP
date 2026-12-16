FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml ./
COPY src/main ./src/main
RUN mvn -B -ntp -DskipTests package && cp target/*.jar /build/application.jar

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/application.jar /app/erp.jar
ENV SPRING_PROFILES_ACTIVE=railway
ENTRYPOINT ["java","-XX:MaxRAMPercentage=60","-jar","/app/erp.jar"]
