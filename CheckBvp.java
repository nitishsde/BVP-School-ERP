import java.util.Properties;
import java.sql.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
class CheckBvp {
 public static void main(String[] args) throws Exception {
  var cfg=new Properties();
  try(var in=Files.newBufferedReader(Path.of("demo-local.properties"), StandardCharsets.UTF_8)){cfg.load(in);}
  for(String key: new String[]{"CAMPUS_DB_USER","CAMPUS_DB_PASSWORD","CAMPUS_PORT","SPRING_DATASOURCE_USERNAME","SPRING_DATASOURCE_PASSWORD","SPRING_DATASOURCE_URL"})
   if(System.getenv(key)!=null)System.out.println("Check environment override: "+key);
  String port=cfg.getProperty("CAMPUS_PORT","3306");
  if(!port.matches("[0-9]{1,5}")) throw new IllegalArgumentException("Check CAMPUS_PORT");
  String url="jdbc:mysql://localhost:"+port+"/bvpcampus10?sslMode=PREFERRED&allowPublicKeyRetrieval=false&serverTimezone=Asia/Kolkata&characterEncoding=utf8&tinyInt1isBit=false&connectTimeout=5000&socketTimeout=7000";
  System.out.println("Checking localhost port "+port+" using the demo configuration");
  try(Connection c=DriverManager.getConnection(url,cfg.getProperty("CAMPUS_DB_USER"),cfg.getProperty("CAMPUS_DB_PASSWORD")); Statement s=c.createStatement()){
   try(ResultSet r=s.executeQuery("SELECT CURRENT_USER(),@@port,DATABASE()")){
    r.next(); System.out.println("Connected: "+r.getString(1)+" port "+r.getString(2)+" database "+r.getString(3));
   }
   for(String t:new String[]{"sessions","users","students"})try(ResultSet r=s.executeQuery("SELECT 1 FROM "+t+" LIMIT 1")){System.out.println(t+" readable");}
   try(ResultSet r=s.executeQuery("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE'")) {
     r.next();System.out.println("Tables visible: "+r.getInt(1));
     if (r.getInt(1)<23) throw new SQLException("Incomplete setup","42S02",1146);
   }
   try(ResultSet r=s.executeQuery("SELECT COUNT(*) FROM students")){r.next();System.out.println("Student records: "+r.getInt(1));}
   System.out.println("DB CHECK PASSED");
  }catch(SQLException e){
   System.err.println("MySQL code "+e.getErrorCode()+" SQLState "+e.getSQLState());
   System.err.println(switch(e.getErrorCode()){
    case 1045 -> "Account rejected. Compare server port with Workbench and check the CREATE USER result from this package.";
    case 1044 -> "Database privilege missing. Check GRANT output.";
    case 1049 -> "Database missing. Run database/SETUP_DEMO.sql on the correct instance.";
    case 1146 -> "Schema incomplete. Check the missing table in MySQL Workbench.";
    default -> "Check the Workbench server, port and driver configuration.";
   });System.exit(1);
  }
 }
}
