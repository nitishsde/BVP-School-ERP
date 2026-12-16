package in.bvp.erp.service;

import java.util.List;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

/** Simple rule based school assistant. No outside service is called and no data leaves the server. */
@Service
public class ChatBot {
    private record Rule(Pattern p, String answer) {}
    private static final List<Rule> RULES = List.of(
            new Rule(Pattern.compile("admission|daakhila|dakhila|enrol|apply|form", Pattern.CASE_INSENSITIVE), "Online admission ke liye Admissions page par form bharein. Aapko ek reference number milega aur school office aapse sampark karega. Madad ke liye 9794377052 par call karein."),
            new Rule(Pattern.compile("fee|fees|shulk|payment|receipt", Pattern.CASE_INSENSITIVE), "Fees class ke hisaab se alag hoti hai. Student Login ke baad dashboard me monthly fee aur receipt dikhti hai. Naye admission ki fee ke liye 9794377052 par call karein."),
            new Rule(Pattern.compile("admit|hall ticket|id card|icard", Pattern.CASE_INSENSITIVE), "Admit card, ID card aur fee receipt Services menu se student ID aur date of birth daal kar download hote hain. Student Login ke andar bhi ye documents milte hain."),
            new Rule(Pattern.compile("login|password|username|user id", Pattern.CASE_INSENSITIVE), "Student ID aur password school office se milta hai. Password bhool jane par office se reset karwayein. Login Student Login page par hota hai."),
            new Rule(Pattern.compile("jee|neet|coaching", Pattern.CASE_INSENSITIVE), "School me JEE aur NEET coaching Class 11 aur 12 ke saath chalti hai. Batch ki jaankari ke liye Admissions page ya 9794377052 par sampark karein."),
            new Rule(Pattern.compile("class|lkg|ukg|science|commerce|arts|standard", Pattern.CASE_INSENSITIVE), "School me LKG, UKG aur Class 1 se 12 tak padhai hoti hai. Class 11 aur 12 me Science, Commerce aur Arts hain."),
            new Rule(Pattern.compile("bus|transport|van|pickup", Pattern.CASE_INSENSITIVE), "Aas-paas ke gaon se school bus chalti hai. Route aur samay Home page ke School bus routes section me hain. Admission form me transport chun sakte hain."),
            new Rule(Pattern.compile("address|location|kahan|where|map|contact|phone|number|call", Pattern.CASE_INSENSITIVE), "School Prasadpur, Dhanghata, Sant Kabir Nagar, Uttar Pradesh me hai. Phone: 9794377052. Contact page par map aur message form hai."),
            new Rule(Pattern.compile("time|timing|samay|holiday|chutti", Pattern.CASE_INSENSITIVE), "School ke samay aur chhutti ki jaankari ke liye News aur Notices dekhein ya 9794377052 par call karein."),
            new Rule(Pattern.compile("hello|hi\\b|namaste|namaskar|hey", Pattern.CASE_INSENSITIVE), "Namaste! Main school ki jaankari de sakta hoon: admission, classes, fees, bus aur login. Aap kya jaanna chahenge?"));
    private static final Pattern CHANGE = Pattern.compile("change|edit|update|badal|add|remove|hata", Pattern.CASE_INSENSITIVE);

    public java.util.Map<String, Object> reply(String last) {
        String text = last == null ? "" : last;
        for (Rule r : RULES) if (r.p.matcher(text).find()) return java.util.Map.of("reply", r.answer, "source", "faq", "canForward", CHANGE.matcher(text).find());
        return java.util.Map.of("reply", "Is bare me meri jaankari kam hai. Kripya 9794377052 par call karein ya Contact page par message bhejein, school office aapse sampark karega.", "source", "faq", "canForward", true);
    }
}
