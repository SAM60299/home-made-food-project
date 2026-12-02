from collections import defaultdict

from django.db import transaction

from .models import (
    DEFAULT_DISCLAIMER,
    SLOT_ORDER_MAP,
    DietDayPlan,
    DietPlan,
    MealSlot,
    PlannedMeal,
    PlanningMode,
)

WEEKDAYS = [
    (0, "Monday", "Mon"),
    (1, "Tuesday", "Tue"),
    (2, "Wednesday", "Wed"),
    (3, "Thursday", "Thu"),
    (4, "Friday", "Fri"),
    (5, "Saturday", "Sat"),
    (6, "Sunday", "Sun"),
]

# Curated homemade meal catalog with realistic sample nutritional estimates.
MEAL_CATALOG = {
    MealSlot.BREAKFAST: [
        {
            "code": "bf_oats_berry_chia",
            "name": "Warm Rolled Oats with Berries & Chia",
            "description": "Creamy stove-top oats simmered with plant milk, topped with blueberries, chia seeds, and cinnamon.",
            "serving_label": "1 bowl (320 g)",
            "prep_time_minutes": 10,
            "calories": 390,
            "protein_g": 14,
            "carbs_g": 58,
            "fat_g": 11,
            "fiber_g": 11,
            "sodium_mg": 140,
            "sugar_g": 12,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Fiber-rich foods", "Lower sodium", "Balanced meals", "Vegan", "Vegetarian"],
            "allergens": ["gluten"],
            "ingredients": [
                {"name": "Rolled oats", "quantity": 70, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Fresh blueberries", "quantity": 80, "unit": "g", "category": "Produce"},
                {"name": "Chia seeds", "quantity": 15, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Unsweetened oat milk", "quantity": 240, "unit": "ml", "category": "Dairy & Alternatives"},
            ],
        },
        {
            "code": "bf_spinach_egg_toast",
            "name": "Herb Scrambled Eggs with Sautéed Spinach & Sourdough",
            "description": "Two pasture-raised eggs gently folded with baby spinach and cherry tomatoes over toasted whole-grain sourdough.",
            "serving_label": "1 plate",
            "prep_time_minutes": 12,
            "calories": 420,
            "protein_g": 24,
            "carbs_g": 34,
            "fat_g": 20,
            "fiber_g": 6,
            "sodium_mg": 380,
            "sugar_g": 5,
            "is_vegetarian": True,
            "is_vegan": False,
            "tags": ["Whole foods", "High protein", "Balanced meals", "Nutrient-dense foods", "Vegetarian"],
            "allergens": ["eggs", "gluten"],
            "ingredients": [
                {"name": "Eggs", "quantity": 2, "unit": "pcs", "category": "Proteins"},
                {"name": "Baby spinach", "quantity": 60, "unit": "g", "category": "Produce"},
                {"name": "Cherry tomatoes", "quantity": 75, "unit": "g", "category": "Produce"},
                {"name": "Whole-grain sourdough bread", "quantity": 2, "unit": "slices", "category": "Grains & Pantry"},
                {"name": "Extra-virgin olive oil", "quantity": 1, "unit": "tbsp", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "bf_greek_yogurt_parfait",
            "name": "Greek Yogurt, Walnut & Pumpkin Seed Parfait",
            "description": "Thick plain Greek yogurt layered with sliced strawberries, toasted walnuts, pumpkin seeds, and a drizzle of honey.",
            "serving_label": "1 bowl (280 g)",
            "prep_time_minutes": 5,
            "calories": 410,
            "protein_g": 25,
            "carbs_g": 32,
            "fat_g": 20,
            "fiber_g": 5,
            "sodium_mg": 115,
            "sugar_g": 16,
            "is_vegetarian": True,
            "is_vegan": False,
            "tags": ["Whole foods", "High protein", "Lower sodium", "Unsaturated fats", "Vegetarian"],
            "allergens": ["dairy", "tree nuts", "nuts"],
            "ingredients": [
                {"name": "Plain Greek yogurt", "quantity": 200, "unit": "g", "category": "Dairy & Alternatives"},
                {"name": "Fresh strawberries", "quantity": 90, "unit": "g", "category": "Produce"},
                {"name": "Walnuts", "quantity": 20, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Pumpkin seeds", "quantity": 15, "unit": "g", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "bf_tofu_turmeric_scramble",
            "name": "Turmeric Tofu & Bell Pepper Breakfast Skillet",
            "description": "Crumbled firm tofu pan-seared with turmeric, bell peppers, zucchini, and fresh herbs served with roasted sweet potato cubes.",
            "serving_label": "1 skillet bowl",
            "prep_time_minutes": 15,
            "calories": 405,
            "protein_g": 23,
            "carbs_g": 42,
            "fat_g": 16,
            "fiber_g": 8,
            "sodium_mg": 240,
            "sugar_g": 8,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "High protein", "Fiber-rich foods", "Lower sodium", "Nutrient-dense foods", "Vegan", "Vegetarian"],
            "allergens": ["soy"],
            "ingredients": [
                {"name": "Firm tofu", "quantity": 150, "unit": "g", "category": "Proteins"},
                {"name": "Sweet potato", "quantity": 120, "unit": "g", "category": "Produce"},
                {"name": "Bell pepper", "quantity": 80, "unit": "g", "category": "Produce"},
                {"name": "Ground turmeric", "quantity": 1, "unit": "tsp", "category": "Herbs & Spices"},
            ],
        },
        {
            "code": "bf_quinoa_apple_bowl",
            "name": "Cinnamon Quinoa, Warm Apple & Sunflower Seed Bowl",
            "description": "Fluffy cooked quinoa tossed with sautéed diced apples, cinnamon, and roasted sunflower seeds for steady morning energy.",
            "serving_label": "1 bowl (300 g)",
            "prep_time_minutes": 15,
            "calories": 380,
            "protein_g": 13,
            "carbs_g": 56,
            "fat_g": 12,
            "fiber_g": 9,
            "sodium_mg": 95,
            "sugar_g": 14,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Fiber-rich foods", "Lower sodium", "Unsaturated fats", "Balanced meals", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Quinoa (uncooked)", "quantity": 65, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Apple", "quantity": 1, "unit": "pc", "category": "Produce"},
                {"name": "Sunflower seeds", "quantity": 20, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Ground cinnamon", "quantity": 1, "unit": "tsp", "category": "Herbs & Spices"},
            ],
        },
        {
            "code": "bf_avocado_chickpea_toast",
            "name": "Smashed Avocado & Lemon Chickpea Rice Cakes",
            "description": "Crisp brown-rice cakes topped with lemon-mashed avocado, spiced chickpeas, microgreens, and cracked black pepper.",
            "serving_label": "2 loaded cakes",
            "prep_time_minutes": 8,
            "calories": 395,
            "protein_g": 12,
            "carbs_g": 46,
            "fat_g": 18,
            "fiber_g": 10,
            "sodium_mg": 210,
            "sugar_g": 4,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Unsaturated fats", "Fiber-rich foods", "Lower sodium", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Brown rice cakes", "quantity": 2, "unit": "pcs", "category": "Grains & Pantry"},
                {"name": "Avocado", "quantity": 0.5, "unit": "pc", "category": "Produce"},
                {"name": "Cooked chickpeas", "quantity": 80, "unit": "g", "category": "Proteins"},
                {"name": "Fresh lemon", "quantity": 0.5, "unit": "pc", "category": "Produce"},
            ],
        },
        {
            "code": "bf_protein_banana_pancakes",
            "name": "Oat-Banana Protein Griddle Cakes",
            "description": "Homemade oat and egg-white griddle cakes lightly sweetened with mashed banana and topped with fresh berries.",
            "serving_label": "3 pancakes",
            "prep_time_minutes": 15,
            "calories": 440,
            "protein_g": 28,
            "carbs_g": 56,
            "fat_g": 10,
            "fiber_g": 8,
            "sodium_mg": 260,
            "sugar_g": 15,
            "is_vegetarian": True,
            "is_vegan": False,
            "tags": ["High protein", "Balanced meals", "Whole foods", "Vegetarian"],
            "allergens": ["eggs", "gluten"],
            "ingredients": [
                {"name": "Rolled oats", "quantity": 60, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Banana", "quantity": 1, "unit": "pc", "category": "Produce"},
                {"name": "Egg whites", "quantity": 150, "unit": "ml", "category": "Proteins"},
                {"name": "Mixed berries", "quantity": 75, "unit": "g", "category": "Produce"},
            ],
        },
    ],
    MealSlot.LUNCH: [
        {
            "code": "ln_med_chicken_quinoa",
            "name": "Mediterranean Lemon-Herb Chicken & Quinoa Bowl",
            "description": "Grilled oregano chicken breast over warm quinoa, cucumber, cherry tomatoes, olives, and lemon-olive oil dressing.",
            "serving_label": "1 hearty bowl",
            "prep_time_minutes": 20,
            "calories": 560,
            "protein_g": 42,
            "carbs_g": 48,
            "fat_g": 21,
            "fiber_g": 8,
            "sodium_mg": 410,
            "sugar_g": 6,
            "is_vegetarian": False,
            "is_vegan": False,
            "tags": ["Whole foods", "High protein", "Unsaturated fats", "Balanced meals", "Lower sodium"],
            "allergens": [],
            "ingredients": [
                {"name": "Chicken breast", "quantity": 150, "unit": "g", "category": "Proteins"},
                {"name": "Quinoa (uncooked)", "quantity": 65, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Cucumber", "quantity": 100, "unit": "g", "category": "Produce"},
                {"name": "Cherry tomatoes", "quantity": 100, "unit": "g", "category": "Produce"},
                {"name": "Extra-virgin olive oil", "quantity": 1, "unit": "tbsp", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "ln_lentil_roasted_veg",
            "name": "Warm Green Lentil & Roasted Root Vegetable Salad",
            "description": "Tender French green lentils tossed with roasted carrots, sweet potato, baby arugula, and mustard-herb vinaigrette.",
            "serving_label": "1 large bowl",
            "prep_time_minutes": 25,
            "calories": 520,
            "protein_g": 22,
            "carbs_g": 68,
            "fat_g": 16,
            "fiber_g": 16,
            "sodium_mg": 290,
            "sugar_g": 11,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Fiber-rich foods", "Lower sodium", "Nutrient-dense foods", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Cooked green lentils", "quantity": 180, "unit": "g", "category": "Proteins"},
                {"name": "Carrots", "quantity": 100, "unit": "g", "category": "Produce"},
                {"name": "Sweet potato", "quantity": 130, "unit": "g", "category": "Produce"},
                {"name": "Baby arugula", "quantity": 50, "unit": "g", "category": "Produce"},
                {"name": "Extra-virgin olive oil", "quantity": 1, "unit": "tbsp", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "ln_salmon_brown_rice",
            "name": "Herb-Baked Salmon with Brown Rice & Steamed Broccoli",
            "description": "Flaky oven-baked salmon fillet with dill and lemon alongside nutty brown rice and crisp-tender broccoli florets.",
            "serving_label": "1 plate",
            "prep_time_minutes": 25,
            "calories": 590,
            "protein_g": 38,
            "carbs_g": 49,
            "fat_g": 25,
            "fiber_g": 7,
            "sodium_mg": 340,
            "sugar_g": 4,
            "is_vegetarian": False,
            "is_vegan": False,
            "tags": ["Whole foods", "Unsaturated fats", "High protein", "Lower sodium", "Nutrient-dense foods"],
            "allergens": ["fish"],
            "ingredients": [
                {"name": "Salmon fillet", "quantity": 150, "unit": "g", "category": "Proteins"},
                {"name": "Brown rice (uncooked)", "quantity": 70, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Broccoli florets", "quantity": 140, "unit": "g", "category": "Produce"},
                {"name": "Fresh dill", "quantity": 10, "unit": "g", "category": "Herbs & Spices"},
            ],
        },
        {
            "code": "ln_chickpea_tahini_wrap",
            "name": "Spiced Chickpea, Cucumber & Herb Harvest Bowl",
            "description": "Cumin-roasted chickpeas over crisp romaine, shredded cabbage, brown rice, and a bright lemon-parsley dressing.",
            "serving_label": "1 bowl",
            "prep_time_minutes": 18,
            "calories": 530,
            "protein_g": 19,
            "carbs_g": 66,
            "fat_g": 19,
            "fiber_g": 14,
            "sodium_mg": 310,
            "sugar_g": 8,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Fiber-rich foods", "Lower sodium", "Balanced meals", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Cooked chickpeas", "quantity": 160, "unit": "g", "category": "Proteins"},
                {"name": "Brown rice (uncooked)", "quantity": 60, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Romaine lettuce", "quantity": 90, "unit": "g", "category": "Produce"},
                {"name": "Red cabbage", "quantity": 70, "unit": "g", "category": "Produce"},
                {"name": "Extra-virgin olive oil", "quantity": 1, "unit": "tbsp", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "ln_turkey_avocado_bowl",
            "name": "Lean Turkey, Black Bean & Avocado Power Bowl",
            "description": "Seasoned ground turkey sautéed with bell peppers and black beans over cilantro-lime brown rice and sliced avocado.",
            "serving_label": "1 power bowl",
            "prep_time_minutes": 20,
            "calories": 610,
            "protein_g": 44,
            "carbs_g": 54,
            "fat_g": 23,
            "fiber_g": 12,
            "sodium_mg": 420,
            "sugar_g": 5,
            "is_vegetarian": False,
            "is_vegan": False,
            "tags": ["High protein", "Fiber-rich foods", "Unsaturated fats", "Balanced meals"],
            "allergens": [],
            "ingredients": [
                {"name": "Lean ground turkey", "quantity": 150, "unit": "g", "category": "Proteins"},
                {"name": "Cooked black beans", "quantity": 100, "unit": "g", "category": "Proteins"},
                {"name": "Brown rice (uncooked)", "quantity": 65, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Avocado", "quantity": 0.5, "unit": "pc", "category": "Produce"},
                {"name": "Bell pepper", "quantity": 80, "unit": "g", "category": "Produce"},
            ],
        },
        {
            "code": "ln_tofu_edamame_soba",
            "name": "Ginger-Garlic Baked Tofu & Edamame Buckwheat Bowl",
            "description": "Crispy baked tofu and shelled edamame tossed with steamed bok choy, shredded carrots, and sesame-free ginger dressing over buckwheat.",
            "serving_label": "1 bowl",
            "prep_time_minutes": 22,
            "calories": 540,
            "protein_g": 30,
            "carbs_g": 58,
            "fat_g": 18,
            "fiber_g": 11,
            "sodium_mg": 360,
            "sugar_g": 7,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["High protein", "Whole foods", "Fiber-rich foods", "Nutrient-dense foods", "Vegan", "Vegetarian"],
            "allergens": ["soy"],
            "ingredients": [
                {"name": "Firm tofu", "quantity": 150, "unit": "g", "category": "Proteins"},
                {"name": "Shelled edamame", "quantity": 80, "unit": "g", "category": "Proteins"},
                {"name": "Buckwheat groats", "quantity": 65, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Bok choy", "quantity": 120, "unit": "g", "category": "Produce"},
            ],
        },
        {
            "code": "ln_white_bean_spinach_stew",
            "name": "Tuscan White Bean, Kale & Rosemary Soup",
            "description": "Hearty homemade cannellini bean stew simmered with lacinato kale, diced tomatoes, garlic, and fragrant rosemary.",
            "serving_label": "1 deep bowl (420 g)",
            "prep_time_minutes": 25,
            "calories": 485,
            "protein_g": 21,
            "carbs_g": 64,
            "fat_g": 14,
            "fiber_g": 15,
            "sodium_mg": 320,
            "sugar_g": 8,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Fiber-rich foods", "Lower sodium", "Unsaturated fats", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Cooked cannellini beans", "quantity": 200, "unit": "g", "category": "Proteins"},
                {"name": "Kale", "quantity": 90, "unit": "g", "category": "Produce"},
                {"name": "Diced tomatoes", "quantity": 150, "unit": "g", "category": "Produce"},
                {"name": "Extra-virgin olive oil", "quantity": 1, "unit": "tbsp", "category": "Grains & Pantry"},
            ],
        },
    ],
    MealSlot.DINNER: [
        {
            "code": "dn_lemon_cod_quinoa",
            "name": "Pan-Seared Lemon Cod with Roasted Zucchini & Quinoa",
            "description": "Lightly seared white fish finished with lemon zest and parsley, served over herbed quinoa and roasted zucchini.",
            "serving_label": "1 dinner plate",
            "prep_time_minutes": 22,
            "calories": 520,
            "protein_g": 40,
            "carbs_g": 45,
            "fat_g": 18,
            "fiber_g": 7,
            "sodium_mg": 330,
            "sugar_g": 6,
            "is_vegetarian": False,
            "is_vegan": False,
            "tags": ["Whole foods", "High protein", "Lower sodium", "Unsaturated fats", "Nutrient-dense foods"],
            "allergens": ["fish"],
            "ingredients": [
                {"name": "Cod fillet", "quantity": 170, "unit": "g", "category": "Proteins"},
                {"name": "Zucchini", "quantity": 160, "unit": "g", "category": "Produce"},
                {"name": "Quinoa (uncooked)", "quantity": 65, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Extra-virgin olive oil", "quantity": 1, "unit": "tbsp", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "dn_red_lentil_dal",
            "name": "Homemade Spiced Red Lentil Dal with Basmati & Spinach",
            "description": "Velvety red lentils simmered with ginger, cumin, turmeric, and baby spinach, served with steamed brown basmati rice.",
            "serving_label": "1 bowl + rice",
            "prep_time_minutes": 28,
            "calories": 550,
            "protein_g": 23,
            "carbs_g": 78,
            "fat_g": 13,
            "fiber_g": 15,
            "sodium_mg": 280,
            "sugar_g": 6,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Fiber-rich foods", "Lower sodium", "Balanced meals", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Red lentils (dry)", "quantity": 85, "unit": "g", "category": "Proteins"},
                {"name": "Brown basmati rice", "quantity": 65, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Baby spinach", "quantity": 80, "unit": "g", "category": "Produce"},
                {"name": "Fresh ginger", "quantity": 10, "unit": "g", "category": "Herbs & Spices"},
            ],
        },
        {
            "code": "dn_herb_chicken_sweet_potato",
            "name": "Rosemary Sheet-Pan Chicken, Sweet Potato & Green Beans",
            "description": "Oven-roasted chicken thighs (skinless) with caramelized sweet potato wedges and garlic green beans.",
            "serving_label": "1 plate",
            "prep_time_minutes": 30,
            "calories": 580,
            "protein_g": 43,
            "carbs_g": 48,
            "fat_g": 22,
            "fiber_g": 8,
            "sodium_mg": 350,
            "sugar_g": 10,
            "is_vegetarian": False,
            "is_vegan": False,
            "tags": ["Whole foods", "High protein", "Balanced meals", "Lower sodium"],
            "allergens": [],
            "ingredients": [
                {"name": "Skinless chicken breast", "quantity": 165, "unit": "g", "category": "Proteins"},
                {"name": "Sweet potato", "quantity": 180, "unit": "g", "category": "Produce"},
                {"name": "Green beans", "quantity": 140, "unit": "g", "category": "Produce"},
                {"name": "Extra-virgin olive oil", "quantity": 1, "unit": "tbsp", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "dn_black_bean_stuffed_peppers",
            "name": "Quinoa & Black Bean Stuffed Bell Peppers",
            "description": "Sweet roasted bell peppers filled with seasoned black beans, quinoa, corn, diced tomatoes, and fresh cilantro.",
            "serving_label": "2 stuffed halves",
            "prep_time_minutes": 32,
            "calories": 510,
            "protein_g": 20,
            "carbs_g": 72,
            "fat_g": 14,
            "fiber_g": 16,
            "sodium_mg": 270,
            "sugar_g": 11,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Fiber-rich foods", "Lower sodium", "Nutrient-dense foods", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Bell peppers", "quantity": 2, "unit": "pcs", "category": "Produce"},
                {"name": "Cooked black beans", "quantity": 140, "unit": "g", "category": "Proteins"},
                {"name": "Quinoa (uncooked)", "quantity": 60, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Diced tomatoes", "quantity": 120, "unit": "g", "category": "Produce"},
            ],
        },
        {
            "code": "dn_roasted_chickpea_cauliflower",
            "name": "Warm Mediterranean Chickpea & Cauliflower Bake",
            "description": "Golden roasted cauliflower florets and chickpeas tossed with lemon, garlic, parsley, and a bed of warm millet.",
            "serving_label": "1 plate",
            "prep_time_minutes": 28,
            "calories": 525,
            "protein_g": 18,
            "carbs_g": 68,
            "fat_g": 19,
            "fiber_g": 13,
            "sodium_mg": 250,
            "sugar_g": 7,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Unsaturated fats", "Fiber-rich foods", "Lower sodium", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Cauliflower florets", "quantity": 200, "unit": "g", "category": "Produce"},
                {"name": "Cooked chickpeas", "quantity": 150, "unit": "g", "category": "Proteins"},
                {"name": "Millet (uncooked)", "quantity": 60, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Extra-virgin olive oil", "quantity": 1.5, "unit": "tbsp", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "dn_tempeh_broccoli_stirfry",
            "name": "Ginger-Lime Tempeh & Broccoli Brown Rice Skillet",
            "description": "Pan-browned tempeh cubes stir-fried with broccoli, snap peas, carrots, and fresh lime over steamed brown rice.",
            "serving_label": "1 bowl",
            "prep_time_minutes": 20,
            "calories": 575,
            "protein_g": 32,
            "carbs_g": 60,
            "fat_g": 21,
            "fiber_g": 12,
            "sodium_mg": 310,
            "sugar_g": 6,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["High protein", "Whole foods", "Fiber-rich foods", "Balanced meals", "Vegan", "Vegetarian"],
            "allergens": ["soy"],
            "ingredients": [
                {"name": "Tempeh", "quantity": 140, "unit": "g", "category": "Proteins"},
                {"name": "Broccoli florets", "quantity": 140, "unit": "g", "category": "Produce"},
                {"name": "Snap peas", "quantity": 80, "unit": "g", "category": "Produce"},
                {"name": "Brown rice (uncooked)", "quantity": 65, "unit": "g", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "dn_lean_beef_quinoa_greens",
            "name": "Lean Sirloin Strips with Garlic Greens & Quinoa",
            "description": "Quick-seared lean beef sirloin strips paired with sautéed Swiss chard, bell peppers, and fluffy quinoa.",
            "serving_label": "1 plate",
            "prep_time_minutes": 22,
            "calories": 605,
            "protein_g": 45,
            "carbs_g": 46,
            "fat_g": 24,
            "fiber_g": 7,
            "sodium_mg": 370,
            "sugar_g": 5,
            "is_vegetarian": False,
            "is_vegan": False,
            "tags": ["High protein", "Nutrient-dense foods", "Balanced meals"],
            "allergens": [],
            "ingredients": [
                {"name": "Lean beef sirloin", "quantity": 150, "unit": "g", "category": "Proteins"},
                {"name": "Swiss chard", "quantity": 120, "unit": "g", "category": "Produce"},
                {"name": "Quinoa (uncooked)", "quantity": 65, "unit": "g", "category": "Grains & Pantry"},
                {"name": "Extra-virgin olive oil", "quantity": 1, "unit": "tbsp", "category": "Grains & Pantry"},
            ],
        },
    ],
    MealSlot.SNACK: [
        {
            "code": "sn_apple_pumpkin_seeds",
            "name": "Crisp Apple Slices with Roasted Pumpkin Seeds",
            "description": "Fresh honeycrisp apple slices paired with lightly toasted unsalted pumpkin seeds.",
            "serving_label": "1 snack portion",
            "prep_time_minutes": 3,
            "calories": 230,
            "protein_g": 8,
            "carbs_g": 28,
            "fat_g": 11,
            "fiber_g": 6,
            "sodium_mg": 25,
            "sugar_g": 18,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Lower sodium", "Fiber-rich foods", "Unsaturated fats", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Apple", "quantity": 1, "unit": "pc", "category": "Produce"},
                {"name": "Unsalted pumpkin seeds", "quantity": 25, "unit": "g", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "sn_hummus_veggie_sticks",
            "name": "Lemon-Garlic Hummus with Carrot & Cucumber Sticks",
            "description": "Homemade chickpea hummus served with crunchy carrot batons and English cucumber slices.",
            "serving_label": "1 snack bowl",
            "prep_time_minutes": 5,
            "calories": 240,
            "protein_g": 9,
            "carbs_g": 27,
            "fat_g": 11,
            "fiber_g": 7,
            "sodium_mg": 190,
            "sugar_g": 6,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Fiber-rich foods", "Lower sodium", "Balanced meals", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Hummus", "quantity": 90, "unit": "g", "category": "Proteins"},
                {"name": "Carrots", "quantity": 100, "unit": "g", "category": "Produce"},
                {"name": "Cucumber", "quantity": 100, "unit": "g", "category": "Produce"},
            ],
        },
        {
            "code": "sn_cottage_cheese_berries",
            "name": "Low-Sodium Cottage Cheese with Blueberries & Flax",
            "description": "Creamy cottage cheese topped with fresh blueberries and ground golden flaxseed for post-workout recovery.",
            "serving_label": "1 cup",
            "prep_time_minutes": 3,
            "calories": 245,
            "protein_g": 22,
            "carbs_g": 18,
            "fat_g": 9,
            "fiber_g": 4,
            "sodium_mg": 290,
            "sugar_g": 11,
            "is_vegetarian": True,
            "is_vegan": False,
            "tags": ["High protein", "Balanced meals", "Whole foods", "Vegetarian"],
            "allergens": ["dairy"],
            "ingredients": [
                {"name": "Low-sodium cottage cheese", "quantity": 160, "unit": "g", "category": "Dairy & Alternatives"},
                {"name": "Fresh blueberries", "quantity": 70, "unit": "g", "category": "Produce"},
                {"name": "Ground flaxseed", "quantity": 10, "unit": "g", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "sn_roasted_chickpeas",
            "name": "Crunchy Herb-Roasted Chickpeas",
            "description": "Oven-crisped chickpeas tossed with smoked paprika, olive oil, and dried thyme.",
            "serving_label": "1/2 cup (75 g)",
            "prep_time_minutes": 10,
            "calories": 220,
            "protein_g": 10,
            "carbs_g": 30,
            "fat_g": 7,
            "fiber_g": 8,
            "sodium_mg": 160,
            "sugar_g": 4,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Fiber-rich foods", "Lower sodium", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Cooked chickpeas", "quantity": 110, "unit": "g", "category": "Proteins"},
                {"name": "Extra-virgin olive oil", "quantity": 0.5, "unit": "tbsp", "category": "Grains & Pantry"},
            ],
        },
        {
            "code": "sn_edamame_sea_salt",
            "name": "Steamed Edamame Pods with Lemon Zest",
            "description": "Warm steamed edamame pods lightly dusted with lemon zest and black pepper.",
            "serving_label": "1 cup pods",
            "prep_time_minutes": 6,
            "calories": 215,
            "protein_g": 18,
            "carbs_g": 16,
            "fat_g": 9,
            "fiber_g": 8,
            "sodium_mg": 120,
            "sugar_g": 3,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["High protein", "Fiber-rich foods", "Lower sodium", "Whole foods", "Vegan", "Vegetarian"],
            "allergens": ["soy"],
            "ingredients": [
                {"name": "Edamame pods", "quantity": 160, "unit": "g", "category": "Proteins"},
                {"name": "Fresh lemon", "quantity": 0.5, "unit": "pc", "category": "Produce"},
            ],
        },
        {
            "code": "sn_pear_sunflower_butter",
            "name": "Sliced Pear with Sunflower Seed Butter",
            "description": "Juicy ripe pear wedges paired with creamy unsweetened sunflower seed butter.",
            "serving_label": "1 snack plate",
            "prep_time_minutes": 3,
            "calories": 250,
            "protein_g": 6,
            "carbs_g": 31,
            "fat_g": 13,
            "fiber_g": 7,
            "sodium_mg": 65,
            "sugar_g": 17,
            "is_vegetarian": True,
            "is_vegan": True,
            "tags": ["Whole foods", "Unsaturated fats", "Fiber-rich foods", "Lower sodium", "Vegan", "Vegetarian"],
            "allergens": [],
            "ingredients": [
                {"name": "Pear", "quantity": 1, "unit": "pc", "category": "Produce"},
                {"name": "Sunflower seed butter", "quantity": 24, "unit": "g", "category": "Grains & Pantry"},
            ],
        },
    ],
}


def _normalize_terms(values):
    return [item.strip().lower() for item in (values or []) if isinstance(item, str) and item.strip()]


def _meal_violates_exclusions(meal, excluded_terms):
    if not excluded_terms:
        return False
    searchable = [meal["name"].lower(), meal["description"].lower()]
    searchable.extend(a.lower() for a in meal.get("allergens", []))
    searchable.extend(ing["name"].lower() for ing in meal.get("ingredients", []))
    haystack = " ".join(searchable)
    for term in excluded_terms:
        if term in haystack:
            return True
    return False


def _is_vegan_required(diet_plan):
    tags = _normalize_terms(diet_plan.combination_tags)
    return diet_plan.diet_preference == "Vegan" or "vegan" in tags


def _is_vegetarian_required(diet_plan):
    tags = _normalize_terms(diet_plan.combination_tags)
    return (
        _is_vegan_required(diet_plan)
        or diet_plan.planning_mode == PlanningMode.VEGETARIAN
        or diet_plan.diet_preference == "Vegetarian"
        or "vegetarian" in tags
    )


def _score_meal(meal, diet_plan):
    score = 0
    meal_tags = set(meal.get("tags", []))

    if diet_plan.planning_mode == PlanningMode.GYM_FITNESS or diet_plan.diet_preference == "High Protein":
        if "High protein" in meal_tags or meal["protein_g"] >= 22:
            score += 4

    if diet_plan.diet_preference == "Low Carb" and meal["carbs_g"] <= 48:
        score += 3

    if diet_plan.diet_preference == "Mediterranean" and "Unsaturated fats" in meal_tags:
        score += 3

    # Only incorporate medical dietary tags when consent was explicitly verified
    if diet_plan.used_medical_personalization and diet_plan.medical_tags_applied:
        for tag in diet_plan.medical_tags_applied:
            if tag in meal_tags:
                score += 5

    # Mildly prefer lower-sodium whole foods when clinician instructions mention sodium/heart
    instructions = (diet_plan.clinician_instructions or "").lower()
    if any(k in instructions for k in ("sodium", "salt", "blood pressure", "heart")):
        if "Lower sodium" in meal_tags:
            score += 4
    if any(k in instructions for k in ("fiber", "sugar", "glucose", "diabetes")):
        if "Fiber-rich foods" in meal_tags:
            score += 4

    return score


def get_compatible_meals(slot, diet_plan):
    """Return catalog meals for a slot filtered by vegan/vegetarian/allergy/avoid rules."""
    candidates = MEAL_CATALOG.get(slot, [])
    require_vegan = _is_vegan_required(diet_plan)
    require_vegetarian = _is_vegetarian_required(diet_plan)
    excluded = _normalize_terms(diet_plan.allergies) + _normalize_terms(diet_plan.ingredients_to_avoid)

    filtered = []
    for meal in candidates:
        if require_vegan and not meal["is_vegan"]:
            continue
        if require_vegetarian and not meal["is_vegetarian"]:
            continue
        if _meal_violates_exclusions(meal, excluded):
            continue
        filtered.append(meal)

    # Fallback if user exclusions were extremely restrictive: relax non-allergy avoids first
    if not filtered:
        allergy_only = _normalize_terms(diet_plan.allergies)
        for meal in candidates:
            if require_vegan and not meal["is_vegan"]:
                continue
            if require_vegetarian and not meal["is_vegetarian"]:
                continue
            if _meal_violates_exclusions(meal, allergy_only):
                continue
            filtered.append(meal)

    if not filtered:
        filtered = [m for m in candidates if (not require_vegan or m["is_vegan"]) and (not require_vegetarian or m["is_vegetarian"])] or list(candidates)

    return sorted(filtered, key=lambda m: (-_score_meal(m, diet_plan), m["code"]))


def _initial_serving_multiplier(target_calories):
    """Snap a gentle serving multiplier around 1.0 based on daily calorie target."""
    baseline = 1750.0
    raw = max(0.75, min(1.5, target_calories / baseline))
    return round(raw * 4) / 4  # quarter-step increments: 0.75, 1.0, 1.25, 1.5


def _build_rationale(meal, diet_plan):
    parts = []
    if diet_plan.used_medical_personalization and diet_plan.medical_tags_applied:
        overlap = [t for t in diet_plan.medical_tags_applied if t in meal.get("tags", [])]
        if overlap:
            parts.append(f"Aligned with consented report dietary context ({', '.join(overlap)}).")
    if diet_plan.planning_mode == PlanningMode.GYM_FITNESS and meal["protein_g"] >= 20:
        parts.append("Supports protein intake for active training and recovery.")
    if not parts:
        parts.append("Selected for balanced macros and whole-food ingredients.")
    return " ".join(parts)


def compute_data_completeness(diet_plan):
    """Return (score: int, notes: list[str]) reflecting how complete user inputs are."""
    score = 45
    notes = []

    if diet_plan.diet_preference:
        score += 10
    if diet_plan.daily_calorie_target:
        score += 10
    if diet_plan.fitness_goals:
        score += 10
    else:
        notes.append("Add fitness or wellness goals to further tailor meal balance.")
    if diet_plan.allergies or diet_plan.ingredients_to_avoid:
        score += 10
    else:
        notes.append("No allergies or excluded ingredients specified.")
    if diet_plan.used_medical_personalization:
        score += 15
    else:
        if diet_plan.source_report_id:
            notes.append("Saved medical report was not applied because explicit consent is not active.")
        else:
            notes.append("Generated from general dietary & lifestyle preferences (no medical report applied).")

    return min(score, 100), notes


def resolve_medical_personalization(user, source_report, allow_medical_flag=None):
    """
    Strictly enforce consent before allowing medical report data in personalization.
    Returns (used_medical_personalization: bool, medical_tags: list[str], disclaimer: str).
    """
    if source_report is None:
        return False, [], DEFAULT_DISCLAIMER

    if source_report.customer_id != user.id:
        return False, [], DEFAULT_DISCLAIMER

    consent = getattr(source_report, "ai_consent", None)
    report_consent_active = bool(consent and consent.active)

    profile = getattr(user, "health_profile", None)
    profile_allows = bool(profile and profile.allow_medical_personalization)
    explicit_allowed = profile_allows if allow_medical_flag is None else bool(allow_medical_flag)

    if not (report_consent_active and explicit_allowed):
        return (
            False,
            [],
            DEFAULT_DISCLAIMER
            + " Saved medical report data was excluded because explicit medical personalization consent is not enabled.",
        )

    insight = getattr(source_report, "ai_insight", None)
    tags = list(insight.suggested_dietary_tags) if insight and insight.suggested_dietary_tags else ["Whole foods", "Balanced meals"]
    disclaimer = (
        f"Educational meal planning preview incorporating consented simulated dietary tags "
        f"({', '.join(tags)}) from '{source_report.title}'. Sample nutritional estimates only — "
        f"not a medical diagnosis or clinical prescription."
    )
    return True, tags, disclaimer


@transaction.atomic
def populate_weekly_plan(diet_plan, seed_offset=0):
    """Deterministically generate (or regenerate) Mon–Sun days and meals for a DietPlan."""
    diet_plan.days.all().delete()

    slots = [MealSlot.BREAKFAST, MealSlot.LUNCH, MealSlot.DINNER, MealSlot.SNACK]
    pools = {slot: get_compatible_meals(slot, diet_plan) for slot in slots}
    multiplier = _initial_serving_multiplier(diet_plan.daily_calorie_target or 2000)

    for day_index, day_name, day_short in WEEKDAYS:
        day_plan = DietDayPlan.objects.create(
            diet_plan=diet_plan,
            day_index=day_index,
            day_name=day_name,
            day_short=day_short,
        )
        for slot in slots:
            pool = pools[slot]
            chosen = pool[(day_index + seed_offset) % len(pool)]
            PlannedMeal.objects.create(
                day_plan=day_plan,
                slot=slot,
                slot_order=SLOT_ORDER_MAP[slot],
                meal_code=chosen["code"],
                name=chosen["name"],
                description=chosen["description"],
                serving_size=multiplier,
                serving_label=chosen["serving_label"],
                prep_time_minutes=chosen["prep_time_minutes"],
                ingredients=chosen["ingredients"],
                dietary_tags=chosen["tags"],
                rationale=_build_rationale(chosen, diet_plan),
                base_calories=chosen["calories"],
                base_protein_g=chosen["protein_g"],
                base_carbs_g=chosen["carbs_g"],
                base_fat_g=chosen["fat_g"],
                base_fiber_g=chosen["fiber_g"],
                base_sodium_mg=chosen["sodium_mg"],
                base_sugar_g=chosen["sugar_g"],
            )
        day_plan.recalculate_nutrition(save=True)

    return diet_plan


def get_replacement_options(planned_meal, diet_plan):
    """Return compatible alternative meals for the same slot (excluding the current meal)."""
    pool = get_compatible_meals(planned_meal.slot, diet_plan)
    alternatives = [m for m in pool if m["code"] != planned_meal.meal_code]
    return alternatives if alternatives else pool


@transaction.atomic
def replace_planned_meal(planned_meal, diet_plan, preferred_meal_code=None):
    """Replace a PlannedMeal with another compatible meal and recalculate day nutrition."""
    options = get_replacement_options(planned_meal, diet_plan)
    chosen = None
    if preferred_meal_code:
        for candidate in options:
            if candidate["code"] == preferred_meal_code:
                chosen = candidate
                break
    if chosen is None:
        chosen = options[0]

    planned_meal.meal_code = chosen["code"]
    planned_meal.name = chosen["name"]
    planned_meal.description = chosen["description"]
    planned_meal.serving_label = chosen["serving_label"]
    planned_meal.prep_time_minutes = chosen["prep_time_minutes"]
    planned_meal.ingredients = chosen["ingredients"]
    planned_meal.dietary_tags = chosen["tags"]
    planned_meal.rationale = _build_rationale(chosen, diet_plan)
    planned_meal.base_calories = chosen["calories"]
    planned_meal.base_protein_g = chosen["protein_g"]
    planned_meal.base_carbs_g = chosen["carbs_g"]
    planned_meal.base_fat_g = chosen["fat_g"]
    planned_meal.base_fiber_g = chosen["fiber_g"]
    planned_meal.base_sodium_mg = chosen["sodium_mg"]
    planned_meal.base_sugar_g = chosen["sugar_g"]
    planned_meal.save()

    planned_meal.day_plan.recalculate_nutrition(save=True)
    return planned_meal


def build_grocery_list(diet_plan):
    """Aggregate all ingredients across Mon–Sun scaled by each meal's serving_size."""
    aggregated = defaultdict(lambda: {"quantity": 0.0, "unit": "", "category": "Grains & Pantry", "meals": set()})

    for day in diet_plan.days.prefetch_related("meals").all():
        for meal in day.meals.all():
            scale = float(meal.serving_size or 1.0)
            for ing in meal.ingredients or []:
                name = str(ing.get("name", "")).strip()
                unit = str(ing.get("unit", "")).strip()
                category = str(ing.get("category", "Grains & Pantry")).strip() or "Grains & Pantry"
                qty = float(ing.get("quantity", 0) or 0) * scale
                if not name:
                    continue
                key = (name.lower(), unit.lower())
                entry = aggregated[key]
                entry["name"] = name
                entry["unit"] = unit
                entry["category"] = category
                entry["quantity"] += qty
                entry["meals"].add(f"{day.day_short}: {meal.name}")

    grouped = defaultdict(list)
    for item in aggregated.values():
        grouped[item["category"]].append(
            {
                "name": item["name"],
                "quantity": round(item["quantity"], 1),
                "unit": item["unit"],
                "category": item["category"],
                "used_in_count": len(item["meals"]),
            }
        )

    categories = []
    for category_name in sorted(grouped.keys()):
        items = sorted(grouped[category_name], key=lambda x: x["name"].lower())
        categories.append({"category": category_name, "items": items})

    total_items = sum(len(c["items"]) for c in categories)
    return {
        "diet_plan_id": str(diet_plan.id),
        "diet_plan_title": diet_plan.title,
        "total_items": total_items,
        "categories": categories,
    }
