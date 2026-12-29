"""Shrink the logo for the phone screens: python screens/prep.py <logo.png>"""
import sys
from pathlib import Path
from PIL import Image
Image.open(sys.argv[1]).convert('RGBA').resize((700,700),Image.LANCZOS).save(Path(__file__).parent/'logo.png')
