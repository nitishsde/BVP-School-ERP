package in.bvp.erp.service;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
@Order(1)
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(name = "app.schema.auto", havingValue = "true")
public class SchemaUpdater implements ApplicationRunner {

    private static final Logger log =
            LoggerFactory.getLogger(SchemaUpdater.class);

    private final JdbcTemplate jdbc;

    public SchemaUpdater(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {

        String sql;

        try (var in = SchemaUpdater.class
                .getResourceAsStream("/db/v9_features.sql")) {

            if (in == null) {
                log.error("v9_features.sql file is missing");
                return;
            }

            sql = new String(
                    in.readAllBytes(),
                    StandardCharsets.UTF_8
            );
        }

        String cleaned = String.join("\n",
                Arrays.stream(sql.split("\n"))
                        .filter(line ->
                                !line.trim().startsWith("--"))
                        .toList());

        int success = 0;
        int failed = 0;
        int step = 0;

        for (String stmt : cleaned.split(";")) {

            String query = stmt.trim();

            if (query.isEmpty()) {
                continue;
            }

            step++;

            try {

                jdbc.execute(query);
                success++;

                log.info("Schema step {} successful", step);

            } catch (BadSqlGrammarException e) {

                failed++;

                var cause = e.getSQLException();

                log.error(
                        "Step {} failed | MySQL Code={} | SQLState={} | Message={}",
                        step,
                        cause.getErrorCode(),
                        cause.getSQLState(),
                        cause.getMessage()
                );

            } catch (Exception e) {

                failed++;

                log.error("Schema step {} failed", step, e);
            }
        }

        log.info("Schema update completed. Success={}, Failed={}",
                success, failed);
    }
}