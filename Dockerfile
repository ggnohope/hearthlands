# Build: Maven builds the web client (frontend-maven-plugin) and packs it into the Spring Boot jar.
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY client/ client/
COPY server/ server/
RUN cd server && ./mvnw -B package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/server/target/hearthlands.jar hearthlands.jar
ENV PORT=8080 DATA_DIR=/app/data
# Free hosting tiers give ~512 MB: let the heap use most of it (the JVM default is only 25%).
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+UseSerialGC"
# Saved rooms live in /app/data: mount a volume or disk there so games survive redeploys.
EXPOSE 8080
CMD ["java", "-jar", "hearthlands.jar"]
