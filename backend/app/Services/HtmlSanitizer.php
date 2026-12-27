<?php

namespace App\Services;

/**
 * Allow-list HTML sanitizer for rich text written by instructors (lesson content).
 * Everything not on the allow-list is removed; dangerous elements are removed with their contents.
 */
final class HtmlSanitizer
{
    private const ALLOWED_TAGS = [
        'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'small', 'mark',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre',
        'a', 'img', 'figure', 'figcaption', 'span', 'div',
        'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
    ];

    /** Removed together with everything inside them. */
    private const DROP_WITH_CONTENT = [
        'script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'svg', 'math', 'template',
        'noscript', 'noembed', 'noframes', 'form', 'input', 'textarea', 'select', 'option', 'button', 'link', 'meta',
        'base', 'head', 'title', 'audio', 'video', 'source', 'track', 'canvas', 'dialog', 'xmp', 'plaintext', 'listing',
    ];

    private const ATTRIBUTES = [
        'a' => ['href', 'title'],
        'img' => ['src', 'alt', 'title', 'width', 'height'],
        'th' => ['colspan', 'rowspan'],
        'td' => ['colspan', 'rowspan'],
    ];

    public static function clean(?string $html): string
    {
        if ($html === null || trim($html) === '') {
            return '';
        }

        $previous = libxml_use_internal_errors(true);
        $doc = new \DOMDocument('1.0', 'UTF-8');
        $doc->loadHTML('<?xml encoding="utf-8" ?><!DOCTYPE html><html><body><div id="__root">' . $html . '</div></body></html>', LIBXML_NONET | LIBXML_NOWARNING | LIBXML_NOERROR);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        $root = $doc->getElementById('__root');
        if (!$root) {
            return htmlspecialchars(strip_tags($html), ENT_QUOTES, 'UTF-8');
        }

        self::walk($root);

        $out = '';
        foreach ($root->childNodes as $child) {
            $out .= $doc->saveHTML($child);
        }

        return trim($out);
    }

    private static function walk(\DOMNode $node): void
    {
        $children = [];
        foreach ($node->childNodes as $child) {
            $children[] = $child;
        }

        foreach ($children as $child) {
            if ($child instanceof \DOMText) {
                continue;
            }
            if (!$child instanceof \DOMElement) {
                $node->removeChild($child); // comments, processing instructions, CDATA, entity references
                continue;
            }

            $tag = strtolower($child->tagName);

            if (in_array($tag, self::DROP_WITH_CONTENT, true)) {
                $node->removeChild($child);
                continue;
            }

            self::walk($child);

            if (!in_array($tag, self::ALLOWED_TAGS, true)) {
                // Unknown element: keep its (already cleaned) children, drop the element itself.
                while ($child->firstChild) {
                    $node->insertBefore($child->firstChild, $child);
                }
                $node->removeChild($child);
                continue;
            }

            self::cleanAttributes($child, $tag);
        }
    }

    private static function cleanAttributes(\DOMElement $el, string $tag): void
    {
        $allowed = self::ATTRIBUTES[$tag] ?? [];
        $names = [];
        foreach ($el->attributes as $attr) {
            $names[] = $attr->name;
        }
        foreach ($names as $name) {
            $lower = strtolower($name);
            if (!in_array($lower, $allowed, true)) {
                $el->removeAttribute($name);
                continue;
            }
            if (($lower === 'href' || $lower === 'src') && !self::safeUrl($el->getAttribute($name), $tag === 'a')) {
                $el->removeAttribute($name);
            }
        }

        if ($tag === 'a' && $el->hasAttribute('href')) {
            $el->setAttribute('rel', 'noopener noreferrer nofollow');
            $el->setAttribute('target', '_blank');
        }
    }

    /** http, https (and mailto for links) or a relative URL. Everything else, including javascript: and data:, is refused. */
    public static function safeUrl(string $url, bool $allowMailto = false): bool
    {
        $compact = preg_replace('/[\x00-\x20\x7F-\x9F]+/u', '', $url) ?? '';
        if ($compact === '') {
            return false;
        }
        if (preg_match('/^([a-z][a-z0-9+.\-]*):/i', $compact, $m)) {
            $scheme = strtolower($m[1]);

            return in_array($scheme, ['http', 'https'], true) || ($allowMailto && $scheme === 'mailto');
        }

        return true; // relative URL: it has no scheme, so it cannot run script
    }
}
