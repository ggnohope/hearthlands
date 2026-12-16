package com.hearthlands.game;

/** An illegal action. The message is a short error code that the client translates. */
public class GameException extends RuntimeException {
    private static final long serialVersionUID = 1L;

    public GameException(String code) { super(code, null, false, false); }
}
