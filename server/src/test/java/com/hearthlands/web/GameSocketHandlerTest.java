package com.hearthlands.web;

import com.hearthlands.lobby.Json;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

/** The real server on a random port, spoken to like the browser does. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "hearthlands.data-dir=none")
class GameSocketHandlerTest {
    @Value("${local.server.port}")
    int port;

    @Test
    @SuppressWarnings("unchecked")
    void createsARoomAndAnswersBadMessages() throws Exception {
        BlockingQueue<String> inbox = new LinkedBlockingQueue<>();
        WebSocket ws = HttpClient.newHttpClient().newWebSocketBuilder()
                .buildAsync(URI.create("ws://localhost:" + port + "/ws"), new WebSocket.Listener() {
                    private final StringBuilder text = new StringBuilder();

                    @Override
                    public CompletionStage<?> onText(WebSocket socket, CharSequence data, boolean last) {
                        text.append(data);
                        if (last) {
                            inbox.add(text.toString());
                            text.setLength(0);
                        }
                        socket.request(1);
                        return null;
                    }
                }).join();

        ws.sendText("{\"t\":\"create\",\"name\":\"Lam\"}", true).join();
        Map<String, Map<String, Object>> byType = new HashMap<>();
        for (int i = 0; i < 2; i++) {
            Map<String, Object> msg = Json.parseObject(next(inbox));
            byType.put((String) msg.get("t"), msg);
        }
        assertNotNull(byType.get("joined"), "joined message");
        Map<String, Object> room = (Map<String, Object>) byType.get("state").get("room");
        assertEquals(byType.get("joined").get("code"), room.get("code"));

        ws.sendText("not json", true).join();
        assertEquals("bad_message", Json.parseObject(next(inbox)).get("code"));
        ws.sendClose(WebSocket.NORMAL_CLOSURE, "").join();
    }

    private static String next(BlockingQueue<String> inbox) throws InterruptedException {
        String msg = inbox.poll(5, TimeUnit.SECONDS);
        assertNotNull(msg, "no message from the server within 5 s");
        return msg;
    }
}
