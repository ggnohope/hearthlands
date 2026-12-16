package com.hearthlands;

import com.hearthlands.lobby.Store;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.nio.file.Path;

@SpringBootApplication
@EnableScheduling
public class HearthlandsApplication {
    public static void main(String[] args) {
        SpringApplication.run(HearthlandsApplication.class, args);
    }

    /** "none" turns saving off; otherwise rooms are kept as event logs in this folder. */
    @Bean
    Store store(@Value("${hearthlands.data-dir}") String dataDir) {
        return dataDir.equalsIgnoreCase("none") ? Store.NONE : new Store.FileStore(Path.of(dataDir));
    }
}
