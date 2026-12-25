"""What each car is made of: which meshes of CARLA, which pictures, where the makers' marks sit that have to go, how it is cut, bent and dressed. Used by bake.py."""
# picture rectangles are u0, v0, u1, v1 of the source picture (v downwards); boxes are x0, y0, z0, x1, y1, z1 in the frame of the car (x forward, y left, z up, metres)
CAR = {
    'crown': dict(
        whole='parked/SM_FordCrown_parked', bones='cars/SK_Ford_Crown', lights='cars/SM_Lights_Ford_Crown', plates=('cars/SK_Ford_Crown', 'M_Lincoln_License1'),
        doors={1: ('cars/SM_Ford_CrownDoor_Front_L', 'Door_Front_Left'), 2: ('cars/SM_Ford_CrownDoor_Front_R', 'Door_Front_Right'), 3: ('cars/SM_Ford_CrownDoor_Rear_L', 'Door_Rear_Left'), 4: ('cars/SM_Ford_CrownDoor_Rear_R', 'Door_Rear_Right')},
        slots={'Bodywork_Mat': 'paint', 'M_Details': 0, 'M_Glass_Ext': 'glass'}, atlas=['T_Details_FordCrown'], tyre=[(0, .82, .475, .995)],
        logos=[(.085, .145, .152, .235), (.34, .04, .376, .062), (.12, .838, .17, .85), (.305, .838, .355, .85), (.12, .957, .17, .971), (.305, .957, .355, .971)],
        drop=[(-.4, -.45, 1.405, .1, .45, 1.7), (2.71, -.06, .63, 2.745, .06, .69)], roof=(-.11, 1.452), cards=[dict(box=(2.68, -.346, .555, 2.77, .346, .77), least=60)], belt=.98, info=dict(sign=[[-.16, .80, .635, .80], [-.98, -.48, .645, .80], [-.2, .84, .62, .82]], privacy=0, day=0, amber=0)),
}
