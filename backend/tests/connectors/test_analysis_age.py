"""Spec 1140: a Video Lab clip carries its match's age group so the worker's gap fill caps kicks
for that age. Only a single "U<n>" is sent; anything else is left out (the worker then assumes U13).
"""

import pytest

from app.connectors.hudl_metadata import analysis_age


@pytest.mark.parametrize(
    ("item", "age"),
    [
        ({"age_groups": ["U11"], "title": "261122 RCW vs Leamington"}, "U11"),
        ({"age_group": "U10", "title": "Villa vs Stoke"}, "U10"),
        ({"title": "261108 U11 v Stoke (A)"}, "U11"),
        ({"title": "261108 Under 9s v Stoke"}, "U9"),
        ({"age_groups": [], "title": "261122 RCW vs Leamington"}, None),
        ({"age_group": "Unclassified", "title": "261122 RCW vs Leamington"}, None),
        ({"title": "261108 U11/U12 v Stoke"}, None),  # mixed ages: no single cap
        ({}, None),
    ],
)
def test_a_clip_s_age_group_comes_from_the_match(item, age):
    assert analysis_age(item) == age
