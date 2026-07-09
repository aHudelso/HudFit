const setList = document.getElementById("set-list");

const addSetButton =
    document.getElementById("add-set-button");

const totalVolumeDisplay =
    document.getElementById("total-volume");

let sets = [];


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

            <input
                type="number"
                placeholder="Weight"
                value="${set.weight}"
                data-index="${index}"
                class="weight-input"
            >

            <input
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


addSetButton.addEventListener(
    "click",
    addSet
);


// Start with one empty set
addSet();