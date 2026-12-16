package com.hearthlands.web;

import com.hearthlands.lobby.Connection;
import com.hearthlands.lobby.Lobby;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;

/** The game's only endpoint: JSON messages in both directions, routed by the lobby. */
@Component
class GameSocketHandler extends TextWebSocketHandler {
    private static final String CONN = "conn";
    private final Lobby lobby;

    GameSocketHandler(Lobby lobby) {
        this.lobby = lobby;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        session.getAttributes().put(CONN, new SessionConnection(session));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        Connection conn = (Connection) session.getAttributes().get(CONN);
        try {
            lobby.onMessage(conn, message.getPayload());
        } catch (RuntimeException e) {
            conn.send("{\"t\":\"error\",\"code\":\"bad_message\"}");
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        lobby.onClose((Connection) session.getAttributes().get(CONN));
    }

    /** Rooms send from timer and other players' threads; the decorator serialises those sends. */
    private static final class SessionConnection implements Connection {
        private final WebSocketSession session;

        SessionConnection(WebSocketSession session) {
            this.session = new ConcurrentWebSocketSessionDecorator(session, 10_000, 1 << 20);
        }

        @Override
        public void send(String text) {
            if (!session.isOpen()) return;
            try {
                session.sendMessage(new TextMessage(text));
            } catch (IOException | RuntimeException e) {
                close(); // a slow or vanished client: the room sees it as away
            }
        }

        @Override
        public boolean isOpen() {
            return session.isOpen();
        }

        @Override
        public void close() {
            try {
                session.close();
            } catch (IOException ignored) {
                // already gone
            }
        }
    }
}
