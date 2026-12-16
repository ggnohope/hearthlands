package com.hearthlands.lobby;


import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.*;
import java.util.stream.Stream;

/** Append-only event log per room, so rooms survive a server restart. */
public interface Store {
    void append(String code, Map<String, Object> event);

    void delete(String code);

    /** Every stored room: code to its events in order. */
    Map<String, List<Map<String, Object>>> loadAll();

    Store NONE = new Store() {
        public void append(String code, Map<String, Object> event) {}
        public void delete(String code) {}
        public Map<String, List<Map<String, Object>>> loadAll() { return Map.of(); }
    };

    /** One JSON-lines file per room: data/rooms/CODE.jsonl */
    final class FileStore implements Store {
        private static final Logger log = LoggerFactory.getLogger(FileStore.class);
        private final Path dir;

        public FileStore(Path dataDir) {
            this.dir = dataDir.resolve("rooms");
            try {
                Files.createDirectories(dir);
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }

        private Path file(String code) { return dir.resolve(code + ".jsonl"); }

        @Override
        public void append(String code, Map<String, Object> event) {
            try {
                Files.writeString(file(code), Json.write(event) + "\n", StandardCharsets.UTF_8,
                        StandardOpenOption.CREATE, StandardOpenOption.APPEND, StandardOpenOption.WRITE);
            } catch (IOException e) {
                log.error("Could not save room {}: {}", code, e.getMessage());
            }
        }

        @Override
        public void delete(String code) {
            try {
                Files.deleteIfExists(file(code));
            } catch (IOException e) {
                log.warn("Could not delete room {}: {}", code, e.getMessage());
            }
        }

        @Override
        public Map<String, List<Map<String, Object>>> loadAll() {
            Map<String, List<Map<String, Object>>> out = new TreeMap<>();
            try (Stream<Path> files = Files.list(dir)) {
                for (Path p : files.filter(f -> f.getFileName().toString().matches("[A-Z0-9]{3,8}\\.jsonl")).toList()) {
                    String code = p.getFileName().toString().replace(".jsonl", "");
                    List<Map<String, Object>> events = new ArrayList<>();
                    for (String line : Files.readAllLines(p, StandardCharsets.UTF_8)) {
                        if (line.isBlank()) continue;
                        try {
                            events.add(Json.parseObject(line));
                        } catch (RuntimeException e) {
                            break; // a torn last line from a crash: keep what was written before it
                        }
                    }
                    out.put(code, events);
                }
            } catch (IOException e) {
                log.error("Could not read saved rooms: {}", e.getMessage());
            }
            return out;
        }
    }
}
