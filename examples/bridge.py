"""Build a four-piece bridge from local connectors and export its instructions."""
from argparse import ArgumentParser
import json
from pathlib import Path

from brick_engine import Engine


def assemble(engine):
    model = engine.root('3035', id='base', color=71)
    for name, column in [('left', 0), ('right', 6)]:
        engine.add(model, part='3003', id=name, target='base', target_stud=[column, 1],
                   anchor=[0, 0], color=4, structure='桥墩')
    # Align one end. The engine finds the connections at the other end.
    engine.add(model, part='3034', id='deck', target='left', target_stud=[0, 0],
               anchor=[0, 0], color=14, structure='桥面')
    return model


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, help='New directory for the model, BOM and instructions')
    args = parser.parse_args()
    if args.directory.exists():
        parser.error('Choose a new output directory')
    engine = Engine()
    model = assemble(engine)
    check = engine.validate(model)
    if check['status'] != 'pass':
        parser.error(json.dumps(check['geometry'], ensure_ascii=False))
    result = engine.export(model, args.directory)
    print(json.dumps({
        'status': check['status'],
        'parts': len(model['instances']),
        'connections': len(check['connections']),
        'steps': [step['add'] for step in check['order']['grouped_steps']],
        'directory': result['directory'],
    }, indent=2))


if __name__ == '__main__':
    main()
