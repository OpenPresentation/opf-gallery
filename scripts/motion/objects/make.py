"""Films one object or saves its rigged model; see README.md.
   python make.py <object> still <time> <file> [percent] | sheet <file> | film | rig <file.glb>"""
import importlib, sys
importlib.import_module(sys.argv[1]).film.run(sys.argv[2:])
