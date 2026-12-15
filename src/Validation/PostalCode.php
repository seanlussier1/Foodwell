<?php
declare(strict_types=1);

namespace Foodwell\Validation;

/**
 * The one rule for Canadian postal codes. Saved addresses and the
 * delivery-options lookup both use it, so they can never disagree about
 * what counts as a valid code.
 *
 * Accepts "H3N 1X1", "h3n1x1" or " H3N 1X1 " and returns "H3N 1X1".
 * Canada Post never uses D, F, I, O, Q or U, and W and Z never start a code,
 * so "D3N 1X1" or "NOT A CODE" are refused.
 */
final class PostalCode
{
    public const EXAMPLE = 'H3N 1X1';

    private const PATTERN = '/^[ABCEGHJ-NPRSTVXY][0-9][ABCEGHJ-NPRSTV-Z] ?[0-9][ABCEGHJ-NPRSTV-Z][0-9]$/D';

    /** The code written as "A1A 1A1", or null when it is not a Canadian postal code. */
    public static function normalize(string $value): ?string
    {
        $code = strtoupper(trim($value));
        if (!preg_match(self::PATTERN, $code)) {
            return null;
        }
        $compact = str_replace(' ', '', $code);
        return substr($compact, 0, 3) . ' ' . substr($compact, 3);
    }
}
