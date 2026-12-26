import org.junit.Test;
import static org.junit.Assert.*;
import java.io.*;
import java.security.MessageDigest;
import org.linguafranca.pwdb.kdbx.jackson.KdbxDatabase;
import org.linguafranca.pwdb.format.KdbxCredentials;

/** Host spike for KeePassJava2 3.1.0 as a kdbx implementation CANDIDATE, run by
 *  .github/workflows/saku-storage3-spike.yml. Not an endorsement and not a chosen
 *  dependency: 3.1.0 and 2.2.6 both still need interop/fuzz/memory/device spikes per the
 *  independent review. Synthetic passwords only.
 *
 *  Why this spike exists: 2.2.6's SimpleDatabase throws ValueRequiredException on a file
 *  pykeepass 4.2.0 writes, because it requires an IconID element that the kdbx format makes
 *  optional and that pykeepass omits by default. That is a limitation of the library, not a
 *  defect in the file. This test establishes what 3.1.0 does with the same bytes. */
public class Storage3Test {

  private static final String MASTER = "SYNTHETIC-master";

  private KdbxCredentials creds() { return new KdbxCredentials(MASTER.getBytes()); }

  private static String sha256(byte[] b) throws Exception {
    StringBuilder sb = new StringBuilder();
    for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) sb.append(String.format("%02x", x));
    return sb.toString();
  }

  private byte[] resource(String p) throws Exception {
    try (InputStream in = getClass().getResourceAsStream(p); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
      assertNotNull("fixture missing from the test classpath: " + p, in);
      byte[] buf = new byte[8192];
      for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
      return out.toByteArray();
    }
  }

  @Test public void readsBothInteropFilesAndWrites() throws Exception {
    for (String p : new String[]{"/saku-synthetic-2.2.6.kdbx","/saku-pykeepass-roundtrip.kdbx"}) {
      byte[] bytes = resource(p);
      System.out.println("spike: " + p + " sha256=" + sha256(bytes) + " bytes=" + bytes.length);

      KdbxDatabase db = KdbxDatabase.load(creds(), new ByteArrayInputStream(bytes));
      System.out.println("spike: " + p + " loaded, entries=" + db.getRootGroup().getEntries().size()
          + " groups=" + db.getRootGroup().getGroups().size());

      assertEquals("SYNTHETIC-spike", db.findEntries("example.test").get(0).getPassword());
      if (p.contains("pykeepass")) {
        assertEquals("SYNTHETIC-from-python", db.findEntries("python-roundtrip.test").get(0).getPassword());
      }

      ByteArrayOutputStream saved = new ByteArrayOutputStream();
      long t0 = System.nanoTime();
      db.save(creds(), saved);
      long saveMs = (System.nanoTime() - t0) / 1_000_000;
      byte[] out = saved.toByteArray();
      assertTrue("3.1.0 wrote no bytes for " + p, out.length > 0);

      KdbxDatabase back = KdbxDatabase.load(creds(), new ByteArrayInputStream(out));
      assertEquals("SYNTHETIC-spike", back.findEntries("example.test").get(0).getPassword());
      System.out.println("spike: " + p + " re-read its own write, saved=" + out.length
          + " bytes in " + saveMs + "ms, values intact");
    }
  }
}
