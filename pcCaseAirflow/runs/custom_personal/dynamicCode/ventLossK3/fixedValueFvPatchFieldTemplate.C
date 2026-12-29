/*---------------------------------------------------------------------------*\
  =========                 |
  \\      /  F ield         | OpenFOAM: The Open Source CFD Toolbox
   \\    /   O peration     |
    \\  /    A nd           | www.openfoam.com
     \\/     M anipulation  |
-------------------------------------------------------------------------------
    Copyright (C) 2019-2021 OpenCFD Ltd.
    Copyright (C) YEAR AUTHOR, AFFILIATION
-------------------------------------------------------------------------------
License
    This file is part of OpenFOAM.

    OpenFOAM is free software: you can redistribute it and/or modify it
    under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    OpenFOAM is distributed in the hope that it will be useful, but WITHOUT
    ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or
    FITNESS FOR A PARTICULAR PURPOSE.  See the GNU General Public License
    for more details.

    You should have received a copy of the GNU General Public License
    along with OpenFOAM.  If not, see <http://www.gnu.org/licenses/>.

\*---------------------------------------------------------------------------*/

#include "fixedValueFvPatchFieldTemplate.H"
#include "addToRunTimeSelectionTable.H"
#include "fvPatchFieldMapper.H"
#include "volFields.H"
#include "surfaceFields.H"
#include "unitConversion.H"
#include "PatchFunction1.H"

//{{{ begin codeInclude

//}}} end codeInclude


// * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * //

namespace Foam
{

// * * * * * * * * * * * * * * * Local Functions * * * * * * * * * * * * * * //

//{{{ begin localCode

//}}} end localCode


// * * * * * * * * * * * * * * * Global Functions  * * * * * * * * * * * * * //

// dynamicCode:
// SHA1 = 19cef946044643a38f7927be0aec150d6179a228
//
// unique function name that can be checked if the correct library version
// has been loaded
extern "C" void ventLossK3_19cef946044643a38f7927be0aec150d6179a228(bool load)
{
    if (load)
    {
        // Code that can be explicitly executed after loading
    }
    else
    {
        // Code that can be explicitly executed before unloading
    }
}

// * * * * * * * * * * * * * * Static Data Members * * * * * * * * * * * * * //

makeRemovablePatchTypeField
(
    fvPatchScalarField,
    ventLossK3FixedValueFvPatchScalarField
);

} // End namespace Foam


// * * * * * * * * * * * * * * * * Constructors  * * * * * * * * * * * * * * //

Foam::
ventLossK3FixedValueFvPatchScalarField::
ventLossK3FixedValueFvPatchScalarField
(
    const fvPatch& p,
    const DimensionedField<scalar, volMesh>& iF
)
:
    parent_bctype(p, iF)
{
    if (false)
    {
        printMessage("Construct ventLossK3 : patch/DimensionedField");
    }
}


Foam::
ventLossK3FixedValueFvPatchScalarField::
ventLossK3FixedValueFvPatchScalarField
(
    const ventLossK3FixedValueFvPatchScalarField& rhs,
    const fvPatch& p,
    const DimensionedField<scalar, volMesh>& iF,
    const fvPatchFieldMapper& mapper
)
:
    parent_bctype(rhs, p, iF, mapper)
{
    if (false)
    {
        printMessage("Construct ventLossK3 : patch/DimensionedField/mapper");
    }
}


Foam::
ventLossK3FixedValueFvPatchScalarField::
ventLossK3FixedValueFvPatchScalarField
(
    const fvPatch& p,
    const DimensionedField<scalar, volMesh>& iF,
    const dictionary& dict
)
:
    parent_bctype(p, iF, dict)
{
    if (false)
    {
        printMessage("Construct ventLossK3 : patch/dictionary");
    }
}


Foam::
ventLossK3FixedValueFvPatchScalarField::
ventLossK3FixedValueFvPatchScalarField
(
    const ventLossK3FixedValueFvPatchScalarField& rhs
)
:
    parent_bctype(rhs),
    dictionaryContent(rhs)
{
    if (false)
    {
        printMessage("Copy construct ventLossK3");
    }
}


Foam::
ventLossK3FixedValueFvPatchScalarField::
ventLossK3FixedValueFvPatchScalarField
(
    const ventLossK3FixedValueFvPatchScalarField& rhs,
    const DimensionedField<scalar, volMesh>& iF
)
:
    parent_bctype(rhs, iF)
{
    if (false)
    {
        printMessage("Construct ventLossK3 : copy/DimensionedField");
    }
}


// * * * * * * * * * * * * * * * * Destructor  * * * * * * * * * * * * * * * //

Foam::
ventLossK3FixedValueFvPatchScalarField::
~ventLossK3FixedValueFvPatchScalarField()
{
    if (false)
    {
        printMessage("Destroy ventLossK3");
    }
}


// * * * * * * * * * * * * * * * Member Functions  * * * * * * * * * * * * * //

void
Foam::
ventLossK3FixedValueFvPatchScalarField::updateCoeffs()
{
    if (this->updated())
    {
        return;
    }

    if (false)
    {
        printMessage("updateCoeffs ventLossK3");
    }

//{{{ begin code
    #line 16 "/mnt/pcCaseAirflow/runs/custom_personal/0/p/boundaryField/vent_front"
const fvPatchVectorField& Up = patch().lookupPatchField<volVectorField, vector>("U");
   const scalarField Un(Up & patch().nf());
   operator==(0.5*3.0*Un*mag(Un));
//}}} end code

    this->parent_bctype::updateCoeffs();
}


// ************************************************************************* //

