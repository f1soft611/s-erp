package egovframework.com.common.service;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

import org.springframework.web.util.HtmlUtils;

/**
 * 시스템 메일의 공통 레이아웃(카드 + 상단 띠 + 푸터)과 내용 블록 조립기.
 * 화면·업무별 메일은 레이아웃을 다시 만들지 않고 아래 블록만 순서대로 쌓는다.
 * 모든 값은 HTML 이스케이프되고, 같은 내용이 HTML 본문과 텍스트 대체 본문 양쪽으로 만들어진다.
 *
 * <pre>
 * MailTemplate.create("DOCUMENT SHARE", "거래명세서 TS-1")
 *     .paragraph("안녕하세요.").codeBox("접근 코드", code).button("문서 확인하기", link)
 *     .note("유효기간 …").footer("이 메일은 발신 전용입니다.");
 * </pre>
 */
public final class MailTemplate {

    private static final Pattern CONTROL = Pattern.compile("[\\p{Cntrl}&&[^\\n]]");
    private static final Pattern FLAT_CONTROL = Pattern.compile("[\\p{Cntrl}]");
    private static final String FONT =
            "font-family:'Malgun Gothic','Apple SD Gothic Neo',Arial,sans-serif;";

    private final String eyebrow;
    private final String title;
    private final StringBuilder blocks = new StringBuilder();
    private final List<String> plainLines = new ArrayList<String>();
    private String footer = "";
    private String pixelUrl;

    private MailTemplate(String eyebrow, String title) {
        this.eyebrow = eyebrow == null ? "" : eyebrow;
        this.title = title == null ? "" : title;
    }

    /** @param eyebrow 상단 띠의 작은 분류 문구, @param title 상단 띠의 큰 제목 */
    public static MailTemplate create(String eyebrow, String title) {
        return new MailTemplate(eyebrow, title);
    }

    public MailTemplate paragraph(String text) {
        blocks.append("<tr><td style=\"padding:14px 32px 0 32px;color:#1f2937;font-size:15px;line-height:1.7;\">")
                .append(e(text)).append("</td></tr>");
        plainLines.add(plainBlock(text));
        return this;
    }

    public MailTemplate codeBox(String label, String code) {
        blocks.append("<tr><td style=\"padding:20px 32px 0 32px;\">")
                .append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" ")
                .append("style=\"background:#eef3ff;border:1px dashed #93aefc;border-radius:10px;\">")
                .append("<tr><td align=\"center\" style=\"padding:18px 12px;\">")
                .append("<div style=\"color:#475569;font-size:12px;font-weight:bold;letter-spacing:1px;\">")
                .append(e(label)).append("</div>")
                .append("<div style=\"color:#1e3a8a;font-size:30px;font-weight:bold;letter-spacing:6px;margin-top:6px;")
                .append("font-family:Consolas,Menlo,monospace;\">").append(e(code)).append("</div>")
                .append("</td></tr></table></td></tr>");
        plainLines.add(plain(label) + ": " + plain(code));
        return this;
    }

    public MailTemplate button(String label, String url) {
        blocks.append("<tr><td align=\"center\" style=\"padding:22px 32px 0 32px;\">")
                .append("<a href=\"").append(e(url)).append("\" style=\"display:inline-block;background:#1d4ed8;")
                .append("color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 36px;")
                .append("border-radius:8px;\">").append(e(label)).append("</a></td></tr>")
                .append("<tr><td align=\"center\" style=\"padding:8px 32px 0 32px;color:#6b7280;font-size:12px;")
                .append("line-height:1.6;word-break:break-all;\">버튼이 열리지 않으면 아래 주소를 브라우저에 붙여 넣으세요.<br>")
                .append(e(url)).append("</td></tr>");
        plainLines.add(plain(label) + ": " + plain(url));
        return this;
    }

    /** 강조 안내 박스. 줄마다 한 줄로 표시한다. */
    public MailTemplate note(String... lines) {
        blocks.append("<tr><td style=\"padding:24px 32px 0 32px;\">")
                .append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" ")
                .append("style=\"background:#fff7ed;border-radius:10px;\"><tr>")
                .append("<td style=\"padding:14px 16px;color:#9a3412;font-size:13px;line-height:1.7;\">");
        for (int i = 0; i < lines.length; i++) {
            if (i > 0) {
                blocks.append("<br>");
            }
            blocks.append(e(lines[i]));
            plainLines.add(plain(lines[i]));
        }
        blocks.append("</td></tr></table></td></tr>");
        return this;
    }

    public MailTemplate footer(String text) {
        this.footer = text == null ? "" : text;
        return this;
    }

    /** 메일 열람 추정용 1×1 이미지 주소(선택). */
    public MailTemplate trackingPixel(String url) {
        this.pixelUrl = url;
        return this;
    }

    public String html() {
        StringBuilder out = new StringBuilder();
        out.append("<!DOCTYPE html><html lang=\"ko\"><head><meta charset=\"UTF-8\">")
                .append("<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head>")
                .append("<body style=\"margin:0;padding:0;background:#f3f5f9;\">")
                .append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" ")
                .append("style=\"background:#f3f5f9;padding:32px 12px;\"><tr><td align=\"center\">")
                .append("<table role=\"presentation\" width=\"560\" cellpadding=\"0\" cellspacing=\"0\" ")
                .append("style=\"width:100%;max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;")
                .append(FONT).append("\">")
                .append("<tr><td style=\"background:#1d4ed8;padding:28px 32px;\">")
                .append("<div style=\"color:#bfdbfe;font-size:12px;letter-spacing:2px;font-weight:bold;\">")
                .append(e(eyebrow)).append("</div>")
                .append("<div style=\"color:#ffffff;font-size:22px;line-height:1.35;font-weight:bold;margin-top:8px;")
                .append("word-break:break-all;\">").append(e(title)).append("</div></td></tr>")
                .append(blocks)
                .append("<tr><td style=\"padding:24px 32px 28px 32px;color:#9ca3af;font-size:12px;line-height:1.6;\">")
                .append(e(footer)).append("</td></tr>")
                .append("</table></td></tr></table>");
        if (pixelUrl != null && !pixelUrl.isEmpty()) {
            out.append("<img src=\"").append(e(pixelUrl))
                    .append("\" width=\"1\" height=\"1\" alt=\"\" style=\"display:none\"/>");
        }
        return out.append("</body></html>").toString();
    }

    /** HTML을 못 보는 메일 프로그램용 텍스트 본문 */
    public String plainText() {
        StringBuilder out = new StringBuilder();
        out.append('[').append(plain(title)).append("]\n\n");
        for (String line : plainLines) {
            out.append(line).append("\n\n");
        }
        if (!footer.isEmpty()) {
            out.append(plain(footer)).append('\n');
        }
        return out.toString();
    }

    private static String e(String value) {
        return HtmlUtils.htmlEscape(value == null ? "" : value);
    }

    /** 한 줄 값(제목·라벨·코드·주소·안내): 줄바꿈을 포함한 모든 제어문자를 공백으로 바꿔 헤더처럼 보이는 줄을 만들지 못하게 한다. */
    private static String plain(String value) {
        return value == null ? "" : FLAT_CONTROL.matcher(value).replaceAll(" ");
    }

    /** 문단: 줄바꿈은 \n 하나로 맞추고 나머지 제어문자만 공백으로 바꾼다. */
    private static String plainBlock(String value) {
        return value == null ? "" : CONTROL.matcher(value.replace("\r\n", "\n").replace('\r', '\n')).replaceAll(" ");
    }
}
