# Formats CSV

Les fichiers sont encodés en UTF-8 avec BOM, séparateur virgule et fins de ligne CRLF. Les guillemets doubles sont échappés selon les règles CSV usuelles.

Les imports ajoutent des éléments avec de nouveaux identifiants. Ils ne remplacent pas les éléments existants. Les lignes invalides sont ignorées et signalées dans l’interface.

## Épargne — `savings`

| Colonne | Obligatoire | Description |
| --- | --- | --- |
| `name` | oui | Nom du compte |
| `balance` | oui | Solde actuel |
| `partner_share` | non | Quote-part de la compagne en décimal ; `0.5` pour 50 %, `0` par défaut, bornée entre `0` et `1` |
| `annual_return_rate` | non | Rendement annuel moyen en décimal ; `0.03` pour 3 %, `0` par défaut, borné entre `-1` et `1` |
| `monthly_contribution` | non | Versement mensuel prévu pour la prévision, `0` par défaut ; ne crée pas de mouvement bancaire |
| `goal_amount` | non | Montant de l’objectif, `0` par défaut |
| `goal_date` | non | Date ISO `AAAA-MM-JJ` |

## Investissements — `investments`

| Colonne | Obligatoire | Description |
| --- | --- | --- |
| `name` | oui | Nom de la ligne |
| `type` | oui | `etf`, `stock`, `crypto`, `fund` ou `other` |
| `quantity` | oui | Quantité détenue |
| `purchase_price` | oui | Prix d’achat unitaire |
| `current_price` | oui | Prix actuel unitaire |
| `partner_share` | non | Quote-part de la compagne en décimal ; `0.5` pour 50 %, `0` par défaut, bornée entre `0` et `1` |
| `annual_return_rate` | non | Rendement annuel moyen en décimal ; `0.07` pour 7 %, `0` par défaut, borné entre `-1` et `1` |
| `currency` | non | Code ISO à trois lettres ; devise du coffre par défaut et devise unique acceptée |

## Immobilier — `properties`

| Colonne | Obligatoire | Description |
| --- | --- | --- |
| `name` | oui | Nom du bien |
| `usage` | oui | `primary` ou `rental` |
| `address` | non | Adresse |
| `purchase_price` | oui | Prix d’achat |
| `purchase_expenses` | non | Frais d’acquisition |
| `current_value` | oui | Valeur actuelle |
| `partner_share` | non | Quote-part de la compagne en décimal, appliquée à la valeur et à la dette ; `0.5` pour 50 %, `0` par défaut |
| `annual_growth_rate` | non | Appréciation annuelle moyenne en décimal ; `0.02` pour 2 %, `0` par défaut, bornée entre `-1` et `1` |
| `loan_amount` | non | Montant initial du crédit |
| `loan_outstanding` | non | Capital restant dû |
| `annual_loan_rate` | non | Taux nominal annuel du crédit en décimal ; `0.03` pour 3 %, `0` par défaut, borné entre `0` et `1` |
| `monthly_loan_payment` | non | Mensualité comprenant intérêts et capital remboursé |
| `monthly_rent` | non | Loyer mensuel brut |
| `monthly_charges` | non | Charges mensuelles |
| `vacancy_rate` | non | Taux de vacance entre `0` et `1` ; `0.05` pour 5 % |

## Compatibilité et hypothèses

Les colonnes `partner_share`, `annual_return_rate`, `monthly_contribution`, `annual_growth_rate` et `annual_loan_rate` sont optionnelles à l’import. Les anciens fichiers qui ne les contiennent pas restent acceptés et les valeurs correspondantes sont initialisées à `0`. Les taux et quotes-parts sont exprimés en décimal dans les CSV, alors que les formulaires les affichent en pourcentages.

Les taux de rendement sont bornés entre `-1` et `1` ; les quotes-parts et le taux de crédit sont bornés entre `0` et `1`. Les versements mensuels négatifs sont ramenés à `0`. Il est recommandé de saisir des hypothèses réalistes et de vérifier le résultat après import. Ces champs alimentent la répartition par personne et les projections indicatives de la page **Courbes & prévisions**. Le versement mensuel d’épargne ne modifie pas le solde et n’ajoute pas de transaction ; il faut enregistrer les mouvements réels séparément. Pour le crédit, les intérêts mensuels utilisent `capital restant dû × annual_loan_rate / 12`, et la mensualité est ventilée entre intérêts et capital.

## Limites des CSV

Les exports CSV sont des vues simplifiées. Ils ne contiennent pas les mouvements d’épargne, les instantanés historiques, les révisions ni les métadonnées de synchronisation. Pour une sauvegarde complète, utilisez **Exporter la sauvegarde chiffrée** dans **Données & synchronisation**.
