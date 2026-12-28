package dev.mimir.phase0;

import androidx.sqlite.SQLiteConnection;
import androidx.sqlite.SQLiteStatement;
import androidx.sqlite.driver.bundled.BundledSQLiteDriver;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Minimal bridge to the SQLite bundled by androidx (ADR 0002). Capacitor calls plugin methods on a
 * single background thread, so one connection is enough.
 */
@CapacitorPlugin(name = "Phase0Sqlite")
public class SqlitePlugin extends Plugin {

    private SQLiteConnection connection;

    @Override
    public void load() {
        getContext().getDatabasePath("phase0.db").getParentFile().mkdirs();
        connection = new BundledSQLiteDriver().open(getContext().getDatabasePath("phase0.db").getAbsolutePath());
        execute("PRAGMA journal_mode=WAL");
        // FULL: a confirmed commit survives power loss, not only an app crash.
        execute("PRAGMA synchronous=FULL");
    }

    @PluginMethod
    public void run(PluginCall call) {
        try {
            JSArray statements = call.getArray("statements");
            execute("BEGIN IMMEDIATE");
            try {
                for (int i = 0; i < statements.length(); i++) {
                    JSONObject statement = statements.getJSONObject(i);
                    try (Closeable prepared = prepare(statement.getString("sql"), statement.optJSONArray("args"))) {
                        prepared.statement.step();
                    }
                }
                execute("COMMIT");
            } catch (Exception error) {
                execute("ROLLBACK");
                throw error;
            }
            call.resolve();
        } catch (Exception error) {
            call.reject(error.getMessage());
        }
    }

    @PluginMethod
    public void query(PluginCall call) {
        try (Closeable prepared = prepare(call.getString("sql"), call.getArray("args"))) {
            SQLiteStatement statement = prepared.statement;
            JSArray rows = new JSArray();
            while (statement.step()) {
                JSObject row = new JSObject();
                for (int column = 0; column < statement.getColumnCount(); column++) {
                    row.put(statement.getColumnName(column), statement.isNull(column) ? JSONObject.NULL : statement.getText(column));
                }
                rows.put(row);
            }
            JSObject result = new JSObject();
            result.put("rows", rows);
            call.resolve(result);
        } catch (Exception error) {
            call.reject(error.getMessage());
        }
    }

    private void execute(String sql) {
        SQLiteStatement statement = connection.prepare(sql);
        try {
            statement.step();
        } finally {
            statement.close();
        }
    }

    private Closeable prepare(String sql, JSONArray args) throws JSONException {
        SQLiteStatement statement = connection.prepare(sql);
        for (int i = 0; args != null && i < args.length(); i++) {
            if (args.isNull(i)) statement.bindNull(i + 1);
            else statement.bindText(i + 1, args.getString(i));
        }
        return new Closeable(statement);
    }

    private static final class Closeable implements AutoCloseable {
        final SQLiteStatement statement;

        Closeable(SQLiteStatement statement) {
            this.statement = statement;
        }

        @Override
        public void close() {
            statement.close();
        }
    }
}
