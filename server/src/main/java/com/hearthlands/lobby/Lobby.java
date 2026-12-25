package com.hearthlands.lobby;

import com.hearthlands.tutorial.Lesson;
import com.hearthlands.tutorial.Lessons;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/** Routes WebSocket messages to rooms; creates rooms with short shareable codes. */
@Component
public class Lobby {
    private static final Logger log = LoggerFactory.getLogger(Lobby.class);
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom rng = new SecureRandom();
    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    private final Map<Connection, Table> roomOf = new ConcurrentHashMap<>();
    private final Set<String> broken = ConcurrentHashMap.newKeySet();
    private final Store store;

    public Lobby(Store store) {
        this.store = store;
        store.loadAll().forEach((code, events) -> {
            try {
                rooms.put(code, Room.load(code, events, store));
            } catch (RuntimeException e) {
                broken.add(code);
                log.warn("Room {} could not be restored: {}", code, e.toString());
            }
        });
        if (!rooms.isEmpty()) log.info("Restored {} room(s)", rooms.size());
    }

    /** Choice timers and away players. */
    @Scheduled(fixedRate = 1, timeUnit = TimeUnit.SECONDS)
    void tick() {
        long now = System.currentTimeMillis();
        for (Room r : rooms.values()) {
            try {
                r.tick(now);
            } catch (RuntimeException e) {
                log.warn("Timer error in room {}: {}", r.code, e.toString());
            }
        }
    }

    /** Computer players: often enough for their moves to come at an easy, uneven pace. */
    @Scheduled(fixedRate = 250, timeUnit = TimeUnit.MILLISECONDS)
    void playBots() {
        long now = System.currentTimeMillis();
        for (Room r : rooms.values()) {
            try {
                r.playBots(now);
            } catch (RuntimeException e) {
                log.warn("Computer player error in room {}: {}", r.code, e.toString());
            }
        }
    }

    @Scheduled(fixedRate = 10, initialDelay = 10, timeUnit = TimeUnit.MINUTES)
    void cleanup() {
        long now = System.currentTimeMillis();
        rooms.values().removeIf(r -> {
            boolean expired = r.idle() && now - r.lastActive > r.ttl();
            if (expired) store.delete(r.code);
            return expired;
        });
    }

    public void onMessage(Connection conn, String text) {
        Map<String, Object> msg = Json.parseObject(text);
        String type = String.valueOf(msg.get("t"));
        switch (type) {
            case "ping" -> conn.send("{\"t\":\"pong\"}");
            case "create" -> {
                Room room = Room.create(newCode(), store);
                rooms.put(room.code, room);
                enter(conn, room, msg, null);
            }
            case "tutorials" -> conn.send(Json.write(Lessons.catalog()));
            case "tutorial" -> {
                Lesson lesson = Lessons.get(String.valueOf(msg.get("lesson")));
                if (lesson == null) { Room.error(conn, "no_lesson"); return; }
                TutorialRoom t;
                try {
                    t = new TutorialRoom(conn, lesson, msg.get("name") instanceof String s ? s : null);
                } catch (RuntimeException e) {
                    log.warn("Tutorial {} could not start: {}", lesson.id, e.toString());
                    Room.error(conn, "tut_broken");
                    return;
                }
                Table old = roomOf.put(conn, t);
                if (old != null) old.leave(conn);
                t.start();
            }
            case "join" -> {
                String code = String.valueOf(msg.get("code")).trim().toUpperCase();
                Room room = rooms.get(code);
                if (room == null) {
                    Room.error(conn, broken.contains(code) ? "room_broken" : "no_room");
                    return;
                }
                enter(conn, room, msg, msg.get("token") instanceof String s ? s : null);
            }
            default -> {
                Table table = roomOf.get(conn);
                // Not at a table (yet): the page joins again rather than treating it as a lost room.
                if (table == null) Room.error(conn, "not_joined");
                else if (type.equals("leave")) {
                    table.leave(conn);
                    roomOf.remove(conn);
                } else table.handle(conn, msg);
            }
        }
    }

    private void enter(Connection conn, Room room, Map<String, Object> msg, String token) {
        Table old = roomOf.put(conn, room);
        if (old != null && old != room) old.leave(conn);
        room.join(conn, msg.get("name") instanceof String s ? s : null, token);
    }

    public void onClose(Connection conn) {
        Table table = roomOf.remove(conn);
        if (table != null) table.disconnect(conn);
    }

    private String newCode() {
        while (true) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 5; i++) sb.append(CODE_CHARS.charAt(rng.nextInt(CODE_CHARS.length())));
            if (!rooms.containsKey(sb.toString()) && !broken.contains(sb.toString())) return sb.toString();
        }
    }
}
