package com.vsc.jobcard.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.util.List;

@Component
@Profile("cloud")
@ConditionalOnProperty(name = "vsc.seed.demo", havingValue = "true")
public class DemoDataSeeder implements ApplicationRunner {
    private final JdbcTemplate jdbc;
    private final DataSource dataSource;

    public DemoDataSeeder(JdbcTemplate jdbc, DataSource dataSource) {
        this.jdbc = jdbc;
        this.dataSource = dataSource;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // Never overwrite or append to an existing operational database.
        for (String table : List.of("customers", "vehicles", "technicians", "service_bookings", "job_cards")) {
            if (jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class) > 0) return;
        }
        new ResourceDatabasePopulator(new ClassPathResource("cloud-demo-data.sql")).execute(dataSource);
    }
}
