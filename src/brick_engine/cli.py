"""One-shot JSON and persistent JSON-lines entry points for the same engine."""
import argparse
import json
from pathlib import Path
import sys

from .engine import AssemblyError, Engine

CODES = {
    'E_INPUT': 2, 'E_ID': 2, 'E_PART': 3, 'E_INTERFACE': 4, 'E_TARGET': 4,
    'E_TYPE': 5, 'E_AXIS': 5, 'E_ROTATION': 5, 'E_COLLISION': 6,
    'E_SUPPORT': 7, 'E_GROUND': 7, 'E_INSERTION': 8, 'E_ORDER': 8,
}


def dispatch(e, q, sessions=None):
    op = q.get('op')
    args = {k: v for k, v in q.items() if k != 'op'}
    if op == 'catalog':
        return e.list_catalog(**args)
    if op == 'search':
        return {'status': 'pass', 'parts': e.search(**args)}
    if op == 'describe':
        return {'status': 'pass', 'part': e.describe(**args)}
    if sessions is not None:
        return sessions.dispatch(op, args)
    if op == 'root':
        return {'status': 'pass', 'assembly': e.root(**args)}
    if op in ('propose', 'add', 'validate', 'order', 'export'):
        result = getattr(e, op)(**args)
        if op == 'add':
            result['assembly'] = args['assembly']
        return result
    raise AssemblyError('E_INPUT', 'Unknown op',
                        suggestion='Use catalog, search, describe, root, propose, add, validate, order or export')


def if_not_object(q):
    if not isinstance(q, dict):
        raise ValueError('JSON request must be an object')


def _reject_constant(value):
    raise ValueError('Non-finite JSON number: ' + value)


def respond(e, raw, sessions=None):
    try:
        request = json.loads(raw, parse_constant=_reject_constant)
        if_not_object(request)
        result = dispatch(e, request, sessions)
    except AssemblyError as exc:
        return exc.result(), CODES.get(exc.code, 2)
    except (ValueError, KeyError, TypeError, OSError, AttributeError, IndexError) as exc:
        return AssemblyError('E_INPUT', str(exc)).result(), 2
    if result['status'] == 'pass':
        return result, 0
    if result['status'] == 'unknown':
        return result, 10
    # A failed batch returns the offending placement and its error in the reply.
    # Aggregate geometry failures have no top-level error code.
    return result, CODES.get(result.get('error', {}).get('code'), 6)


def main():
    parser = argparse.ArgumentParser(
        description='JSON-in / JSON-out LDraw assembly. Reads one request from stdin or --input. '
                    '+Y is down, 1 LDU = 0.4 mm.',
        epilog='describe: part, compact=true/false (auto compact above 64 interfaces). '
               'add/propose: target_stud=[column,row], anchor=[column,row], or legacy '
               'target_interface=sN, interface=aN. Grid origin: minimum local X/Z stud center. '
               'Column +X, row +Z, before rotation. IDs follow source traversal. '
               'Use matching grid coordinates for aligned stacking. '
               'order returns piece steps plus grouped_steps. export uses grouped steps.',
    )
    parser.add_argument('--input', help='Request JSON file (default stdin)')
    parser.add_argument('--catalog', help='Catalog data directory')
    parser.add_argument('--serve', action='store_true',
                        help='Persistent JSON-lines server using assembly_id. One response per request.')
    parser.add_argument('--state-directory', default='.brickbot', help='Durable assembly directory for --serve')
    args = parser.parse_args()
    engine = Engine(args.catalog) if args.catalog else Engine()
    if args.serve:
        from .session import Sessions
        sessions = Sessions(engine, args.state_directory)
        for line in sys.stdin:
            result, _ = respond(engine, line, sessions)
            print(json.dumps(result, separators=(',', ':')), flush=True)
        return 0
    try:
        raw = Path(args.input).read_text() if args.input else sys.stdin.read()
        result, code = respond(engine, raw)
    except (OSError, UnicodeError) as exc:
        result, code = AssemblyError('E_INPUT', str(exc)).result(), 2
    print(json.dumps(result, separators=(',', ':')))
    return code


if __name__ == '__main__':
    sys.exit(main())
