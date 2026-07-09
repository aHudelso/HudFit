const setList = document.getElementById("set-list");

const screenButtons =
    document.querySelectorAll("[data-screen]");

const addSetButton =
    document.getElementById("add-set-button");

const submitWorkoutButton =
    document.getElementById("submit-workout-button");

const totalVolumeDisplay =
    document.getElementById("total-volume");

const loggedWorkout =
    document.getElementById("logged-workout");

const loggedSetTable =
    document.getElementById("logged-set-table");

const weightEntry =
    document.getElementById("weight-entry");

const saveWeightButton =
    document.getElementById("save-weight-button");

const previousWeightDisplay =
    document.getElementById("previous-weight");

const currentWeightDisplay =
    document.getElementById("current-weight");

let sets = [];

let currentWeight = null;


function showScreen(screenId) {

    const screens =
        document.querySelectorAll(".screen");

    screens.forEach(screen => {

        screen.classList.remove("active-screen");
    });

    document
        .getElementById(screenId)
        .classList.add("active-screen");
}


function addSet() {

    sets.push({
        weight: 0,
        reps: 0
    });

    displaySets();
}


function displaySets() {

    setList.innerHTML = "";

    sets.forEach((set, index) => {

        const setRow =
            document.createElement("div");

        setRow.innerHTML = `
            <p>Set ${index + 1}</p>

            <label for="weight-${index}">Weight</label>

            <input
                id="weight-${index}"
                type="number"
                placeholder="Weight"
                value="${set.weight}"
                data-index="${index}"
                class="weight-input"
            >

            <label for="reps-${index}">Reps</label>

            <input
                id="reps-${index}"
                type="number"
                placeholder="Reps"
                value="${set.reps}"
                data-index="${index}"
                class="reps-input"
            >

            <button
                data-index="${index}"
                class="remove-set-button"
            >
                Remove
            </button>
        `;

        setList.appendChild(setRow);
    });

    connectInputs();

    calculateVolume();
}


function connectInputs() {

    const weightInputs =
        document.querySelectorAll(
            ".weight-input"
        );

    weightInputs.forEach(input => {

        input.addEventListener(
            "input",
            event => {

                const index =
                    event.target.dataset.index;

                sets[index].weight =
                    Number(event.target.value);

                calculateVolume();
            }
        );
    });


    const repsInputs =
        document.querySelectorAll(
            ".reps-input"
        );

    repsInputs.forEach(input => {

        input.addEventListener(
            "input",
            event => {

                const index =
                    event.target.dataset.index;

                sets[index].reps =
                    Number(event.target.value);

                calculateVolume();
            }
        );
    });


    const removeButtons =
        document.querySelectorAll(
            ".remove-set-button"
        );

    removeButtons.forEach(button => {

        button.addEventListener(
            "click",
            event => {

                const index =
                    event.target.dataset.index;

                sets.splice(index, 1);

                displaySets();
            }
        );
    });
}


function calculateVolume() {

    let totalVolume = 0;

    sets.forEach(set => {

        totalVolume +=
            set.weight * set.reps;
    });

    totalVolumeDisplay.textContent =
        totalVolume;
}


function submitWorkout() {

    loggedSetTable.innerHTML = "";

    sets.forEach((set, index) => {

        const setVolume =
            set.weight * set.reps;

        const row =
            document.createElement("tr");

        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${set.weight} lb</td>
            <td>${set.reps}</td>
            <td>${setVolume} lb</td>
        `;

        loggedSetTable.appendChild(row);
    });

    loggedWorkout.classList.remove("hidden");
}


function updateWeight() {

    const newWeight =
        Number(weightEntry.value);

    if (!newWeight) {

        return;
    }

    if (currentWeight !== null) {

        previousWeightDisplay.textContent =
            `${currentWeight} lb`;
    }

    currentWeight = newWeight;

    currentWeightDisplay.textContent =
        `${currentWeight} lb`;

    weightEntry.value = "";
}


screenButtons.forEach(button => {

    button.addEventListener(
        "click",
        event => {

            showScreen(event.target.dataset.screen);
        }
    );
});


addSetButton.addEventListener(
    "click",
    addSet
);

submitWorkoutButton.addEventListener(
    "click",
    submitWorkout
);

saveWeightButton.addEventListener(
    "click",
    updateWeight
);


// Start with one empty set
addSet();
