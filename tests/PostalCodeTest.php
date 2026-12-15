<?php
declare(strict_types=1);

use Foodwell\Validation\PostalCode;
use PHPUnit\Framework\TestCase;

/**
 * Unit tests for PostalCode, the rule shared by saved addresses and the
 * delivery-options lookup. No database or HTTP server is involved.
 */
final class PostalCodeTest extends TestCase
{
    /** @dataProvider accepted */
    public function testValidCodesComeBackAsA1A1A1(string $written, string $stored): void
    {
        self::assertSame($stored, PostalCode::normalize($written));
    }

    public static function accepted(): array
    {
        return [
            'already in the usual form' => ['H3N 1X1', 'H3N 1X1'],
            'no space' => ['H3N1X1', 'H3N 1X1'],
            'lower case' => ['h3n1x1', 'H3N 1X1'],
            'spaces around it' => ['  H3S 1A1  ', 'H3S 1A1'],
            'Toronto' => ['M5V 1X1', 'M5V 1X1'],
            'seed address' => ['H1A 1A2', 'H1A 1A2'],
        ];
    }

    /** @dataProvider refused */
    public function testInvalidCodesAreRefused(string $written): void
    {
        self::assertNull(PostalCode::normalize($written));
    }

    public static function refused(): array
    {
        return [
            'empty' => [''],
            'words' => ['NOT A CODE'],
            'US ZIP code' => ['12345'],
            'only the first half' => ['H3N'],
            'one character short' => ['H3N 1X'],
            'one character too many' => ['H3N 1X12'],
            'D never starts a code' => ['D3N 1X1'],
            'W never starts a code' => ['W3N 1X1'],
            'O is never used' => ['H3O 1X1'],
            'digit and letter swapped' => ['3HN 1X1'],
            'two spaces' => ['H3N  1X1'],
            'dash instead of a space' => ['H3N-1X1'],
            'new line at the end' => ["H3N 1X1\nX"],
        ];
    }
}
