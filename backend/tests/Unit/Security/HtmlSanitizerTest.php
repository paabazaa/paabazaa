<?php

namespace Tests\Unit\Security;

use App\Services\HtmlSanitizer;
use PHPUnit\Framework\TestCase;

class HtmlSanitizerTest extends TestCase
{
    private const TAGS = ['p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'small', 'mark', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'a', 'img', 'figure', 'figcaption', 'span', 'div', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'];

    public static function payloads(): array
    {
        return json_decode(file_get_contents(__DIR__ . '/../../fixtures/xss-payloads.json'), true);
    }

    /** Re-parse the output independently and assert nothing executable is left in it. */
    private function assertInert(string $html, string $payload): void
    {
        $doc = new \DOMDocument();
        libxml_use_internal_errors(true);
        $doc->loadHTML('<?xml encoding="utf-8" ?><div id="r">' . $html . '</div>', LIBXML_NONET);
        libxml_clear_errors();
        foreach ($doc->getElementsByTagName('*') as $el) {
            $tag = strtolower($el->tagName);
            if (in_array($tag, ['html', 'body'], true) || $el->getAttribute('id') === 'r') {
                continue;
            }
            $this->assertContains($tag, self::TAGS, "tag <$tag> survived for payload: $payload");
            foreach ($el->attributes as $attr) {
                $name = strtolower($attr->name);
                $this->assertFalse(str_starts_with($name, 'on'), "attribute $name survived for payload: $payload");
                $this->assertNotContains($name, ['style', 'srcdoc', 'formaction', 'action', 'srcset'], "attribute $name survived for payload: $payload");
                if (in_array($name, ['href', 'src'], true)) {
                    $value = preg_replace('/[\x00-\x20]+/', '', $attr->value);
                    $this->assertDoesNotMatchRegularExpression('/^(javascript|vbscript|data|file):/i', $value, "unsafe $name for payload: $payload");
                }
            }
        }
        $this->assertDoesNotMatchRegularExpression('/<\s*script/i', $html, "script survived for payload: $payload");
    }

    public function test_every_known_xss_payload_is_neutralised(): void
    {
        foreach (self::payloads() as $payload) {
            $this->assertInert(HtmlSanitizer::clean($payload), $payload);
            // Cleaning twice must change nothing: no payload can reappear after a second pass.
            $once = HtmlSanitizer::clean($payload);
            $this->assertSame($once, HtmlSanitizer::clean($once), "not idempotent for payload: $payload");
        }
    }

    public function test_normal_lesson_markup_is_kept(): void
    {
        $html = '<h2>Intro</h2><p>Hello <strong>world</strong> and <em>you</em>.</p><ul><li>One</li><li>Two</li></ul>'
            . '<p><a href="https://example.com/page">link</a> <img src="https://example.com/a.png" alt="A chart"></p>'
            . '<pre><code>echo 1 &lt; 2;</code></pre><table><tr><th>A</th><td colspan="2">B</td></tr></table>';
        $out = HtmlSanitizer::clean($html);
        foreach (['<h2>Intro</h2>', '<strong>world</strong>', '<li>Two</li>', 'href="https://example.com/page"', 'alt="A chart"', '<code>echo 1 &lt; 2;</code>', 'colspan="2"'] as $needle) {
            $this->assertStringContainsString($needle, $out);
        }
    }

    public function test_links_get_noopener_and_relative_urls_are_kept(): void
    {
        $out = HtmlSanitizer::clean('<a href="https://example.com">x</a><a href="/courses">y</a><a href="mailto:a@b.test">m</a>');
        $this->assertStringContainsString('rel="noopener noreferrer nofollow"', $out);
        $this->assertStringContainsString('href="/courses"', $out);
        $this->assertStringContainsString('href="mailto:a@b.test"', $out);
    }

    public function test_empty_and_null_input(): void
    {
        $this->assertSame('', HtmlSanitizer::clean(null));
        $this->assertSame('', HtmlSanitizer::clean('   '));
    }

    public function test_plain_text_angle_brackets_stay_escaped(): void
    {
        $this->assertSame('1 &lt; 2 &amp;&amp; 3 &gt; 2', HtmlSanitizer::clean('1 &lt; 2 &amp;&amp; 3 &gt; 2'));
    }
}
