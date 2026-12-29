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
// SHA1 = b3cbec76baa273e2c1851a93e38f243666bce812
//
// unique function name that can be checked if the correct library version
// has been loaded
extern "C" void mappedHeatGpuOut_b3cbec76baa273e2c1851a93e38f243666bce812(bool load)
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
    mappedHeatGpuOutFixedValueFvPatchScalarField
);

} // End namespace Foam


// * * * * * * * * * * * * * * * * Constructors  * * * * * * * * * * * * * * //

Foam::
mappedHeatGpuOutFixedValueFvPatchScalarField::
mappedHeatGpuOutFixedValueFvPatchScalarField
(
    const fvPatch& p,
    const DimensionedField<scalar, volMesh>& iF
)
:
    parent_bctype(p, iF)
{
    if (false)
    {
        printMessage("Construct mappedHeatGpuOut : patch/DimensionedField");
    }
}


Foam::
mappedHeatGpuOutFixedValueFvPatchScalarField::
mappedHeatGpuOutFixedValueFvPatchScalarField
(
    const mappedHeatGpuOutFixedValueFvPatchScalarField& rhs,
    const fvPatch& p,
    const DimensionedField<scalar, volMesh>& iF,
    const fvPatchFieldMapper& mapper
)
:
    parent_bctype(rhs, p, iF, mapper)
{
    if (false)
    {
        printMessage("Construct mappedHeatGpuOut : patch/DimensionedField/mapper");
    }
}


Foam::
mappedHeatGpuOutFixedValueFvPatchScalarField::
mappedHeatGpuOutFixedValueFvPatchScalarField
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
        printMessage("Construct mappedHeatGpuOut : patch/dictionary");
    }
}


Foam::
mappedHeatGpuOutFixedValueFvPatchScalarField::
mappedHeatGpuOutFixedValueFvPatchScalarField
(
    const mappedHeatGpuOutFixedValueFvPatchScalarField& rhs
)
:
    parent_bctype(rhs),
    dictionaryContent(rhs)
{
    if (false)
    {
        printMessage("Copy construct mappedHeatGpuOut");
    }
}


Foam::
mappedHeatGpuOutFixedValueFvPatchScalarField::
mappedHeatGpuOutFixedValueFvPatchScalarField
(
    const mappedHeatGpuOutFixedValueFvPatchScalarField& rhs,
    const DimensionedField<scalar, volMesh>& iF
)
:
    parent_bctype(rhs, iF)
{
    if (false)
    {
        printMessage("Construct mappedHeatGpuOut : copy/DimensionedField");
    }
}


// * * * * * * * * * * * * * * * * Destructor  * * * * * * * * * * * * * * * //

Foam::
mappedHeatGpuOutFixedValueFvPatchScalarField::
~mappedHeatGpuOutFixedValueFvPatchScalarField()
{
    if (false)
    {
        printMessage("Destroy mappedHeatGpuOut");
    }
}


// * * * * * * * * * * * * * * * Member Functions  * * * * * * * * * * * * * //

void
Foam::
mappedHeatGpuOutFixedValueFvPatchScalarField::updateCoeffs()
{
    if (this->updated())
    {
        return;
    }

    if (false)
    {
        printMessage("updateCoeffs mappedHeatGpuOut");
    }

//{{{ begin code
    #line 12 "/mnt/pcCaseAirflow/runs/custom_personal/0/T/boundaryField/gpu_out"
const volScalarField& Tf=db().lookupObject<volScalarField>("T"); const label id=patch().boundaryMesh().findPatchID("gpu_in"); const scalarField& Ts=Tf.boundaryField()[id]; const scalarField& a=patch().boundaryMesh()[id].magSf(); operator==(gSum(a*Ts)/gSum(a) + 6.227311827242747);
//}}} end code

    this->parent_bctype::updateCoeffs();
}


// ************************************************************************* //

