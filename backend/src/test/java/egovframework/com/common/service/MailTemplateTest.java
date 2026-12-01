package egovframework.com.common.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class MailTemplateTest {

    private MailTemplate sample() {
        return MailTemplate.create("DOCUMENT SHARE", "거래명세서 TS-1")
                .paragraph("세상종합상사 님, 안녕하세요.")
                .paragraph("문서가 공유되었습니다.")
                .codeBox("접근 코드", "ABCD2345")
                .button("문서 확인하기", "https://erp.example.com/share/tok")
                .note("유효기간 2026-12-07 00:00 까지", "접근 코드를 다른 사람에게 알려 주지 마세요.")
                .footer("이 메일은 발신 전용입니다.")
                .trackingPixel("https://api.example.com/api/public/mail-track/t1.gif");
    }

    @Test
    void htmlHasTheCommonLayoutAndEveryContentBlock() {
        String html = sample().html();

        assertThat(html).startsWith("<!DOCTYPE html>").contains("role=\"presentation\"").contains("max-width:560px");
        assertThat(html).contains("DOCUMENT SHARE").contains("거래명세서 TS-1").contains("세상종합상사 님, 안녕하세요.")
                .contains("접근 코드").contains("ABCD2345").contains("문서 확인하기")
                .contains("href=\"https://erp.example.com/share/tok\"")
                .contains("유효기간 2026-12-07 00:00 까지").contains("접근 코드를 다른 사람에게 알려 주지 마세요.")
                .contains("이 메일은 발신 전용입니다.")
                .contains("src=\"https://api.example.com/api/public/mail-track/t1.gif\"");
    }

    @Test
    void blocksAppearInTheOrderTheyWereAdded() {
        String html = sample().html();
        assertThat(html.indexOf("문서가 공유되었습니다.")).isLessThan(html.indexOf("ABCD2345"));
        assertThat(html.indexOf("ABCD2345")).isLessThan(html.indexOf("문서 확인하기"));
        assertThat(html.indexOf("문서 확인하기")).isLessThan(html.indexOf("유효기간"));
        assertThat(html.indexOf("유효기간")).isLessThan(html.indexOf("발신 전용"));
    }

    @Test
    void plainTextCarriesTheSameContentWithoutMarkup() {
        String plain = sample().plainText();

        assertThat(plain).contains("[거래명세서 TS-1]").contains("세상종합상사 님, 안녕하세요.")
                .contains("접근 코드: ABCD2345").contains("문서 확인하기: https://erp.example.com/share/tok")
                .contains("유효기간 2026-12-07 00:00 까지").contains("이 메일은 발신 전용입니다.")
                .doesNotContain("<").doesNotContain("mail-track");
    }

    @Test
    void everyValueIsHtmlEscapedSoCallersCannotInjectMarkup() {
        String evil = "<script>alert(1)</script>\"x\"";
        String html = MailTemplate.create("<b>E</b>", evil)
                .paragraph(evil).codeBox(evil, evil).button(evil, "https://a.example/?q=\"><img src=x>")
                .note(evil).footer(evil).trackingPixel("https://a.example/\"onerror=\"x").html();

        assertThat(html).doesNotContain("<script>").doesNotContain("<b>E</b>").doesNotContain("<img src=x>")
                .doesNotContain("\"onerror=\"");
        assertThat(html).contains("&lt;script&gt;alert(1)&lt;/script&gt;");
    }

    @Test
    void noTrackingPixelUnlessRequested() {
        String html = MailTemplate.create("E", "T").paragraph("p").html();
        assertThat(html).doesNotContain("<img");
    }

    @Test
    void plainTextStripsControlCharactersFromValues() {
        String plain = MailTemplate.create("E", "제목\r\nBcc: x@example.com").paragraph("a\r\nb").plainText();
        assertThat(plain).doesNotContain("\r").doesNotContain("제목\nBcc");
    }
}
