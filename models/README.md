# models/

`character.glb` is **not included** in this archive. It must be generated, so the
project never ships a placeholder human.

Generate it with Blender 4.2 or newer, from the project root:

    blender --background --python blender/generate_darius_cole.py

This writes `models/character.glb` containing the rigged Darius Cole mesh and all
ten clips: Idle, Walking, Running, Jumping, Landing, Sitting, StandingUp,
Punching, LyingDown, GettingUp.
